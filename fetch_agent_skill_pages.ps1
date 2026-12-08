$ErrorActionPreference = 'Stop'
$content = Get-Content 'app/page.tsx' -Raw
$entries = [regex]::Matches($content, '(?m)^\s*(?<name>"[^"]+"|[A-Za-z0-9 &-]+): \{[^\r\n]+source: "(?<url>https://zzz\.gachabase\.net/[^\"]+)"')
$target = Join-Path (Get-Location) 'data/.agent-skill-pages'
New-Item -ItemType Directory -Force -Path $target | Out-Null
foreach ($entry in $entries) {
  $name = $entry.Groups['name'].Value.Trim('"')
  $url = $entry.Groups['url'].Value
  if ($url -notmatch '/agents/(?<id>\d+)/(?<slug>[^/?]+)') { continue }
  $agentId = $Matches['id']
  $slug = $Matches['slug']
  $output = Join-Path $target "$agentId.html"
  if (Test-Path $output) { continue }
  $pageUrl = "https://zzz.gachabase.net/agents/$agentId/$slug/release?lang=en"
  try {
    Invoke-WebRequest -Uri $pageUrl -MaximumRedirection 10 -OutFile $output
    Write-Output "$name|$agentId|ok"
  } catch {
    try {
      Invoke-WebRequest -Uri $url -MaximumRedirection 10 -OutFile $output
      Write-Output "$name|$agentId|ok|source-fallback"
    } catch {
      Write-Output "$name|$agentId|failed|$($_.Exception.Message)"
    }
  }
}
