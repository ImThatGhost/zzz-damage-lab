"use client";

import { useEffect, useState } from "react";

export default function Channel({ videoId, name, icon }: { videoId?: string; name?: string; icon?: string }) {
  const [found, setFound] = useState<{ name?: string; icon?: string } | null>(null);
  useEffect(() => {
    setFound(null);
    // Look the channel up unless the event already has both a name and a picture.
    if ((name && icon) || !videoId) return;
    let active = true;
    fetch(`/api/events/channel?v=${videoId}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (active) setFound(data); })
      .catch(() => { /* Leave the channel off the card. */ });
    return () => { active = false; };
  }, [videoId, name, icon]);

  // Anything typed into the event wins over what was looked up.
  const channel = { name: name || found?.name, icon: icon || found?.icon };

  if (!channel.name) return null;
  const round = { width: 28, height: 28, borderRadius: "50%", flexShrink: 0 };
  return <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
    {channel.icon
      ? <img src={channel.icon} alt="" referrerPolicy="no-referrer" style={{ ...round, objectFit: "cover" }} />
      : <span aria-hidden="true" style={{ ...round, display: "grid", placeItems: "center", background: "#ffffff26" }}>{channel.name.charAt(0)}</span>}
    <span style={{ fontSize: 14 }}>{channel.name}</span>
  </span>;
}
