"use client";

import { useEffect, useState } from "react";

export default function Channel({ videoId }: { videoId: string }) {
  const [channel, setChannel] = useState<{ name?: string; icon?: string } | null>(null);
  useEffect(() => {
    let active = true;
    fetch(`/api/events/channel?v=${videoId}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (active) setChannel(data); })
      .catch(() => { /* Leave the channel off the card. */ });
    return () => { active = false; };
  }, [videoId]);

  if (!channel?.name) return null;
  const round = { width: 28, height: 28, borderRadius: "50%", flexShrink: 0 };
  return <span style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
    {channel.icon
      ? <img src={channel.icon} alt="" referrerPolicy="no-referrer" style={{ ...round, objectFit: "cover" }} />
      : <span aria-hidden="true" style={{ ...round, display: "grid", placeItems: "center", background: "#ffffff26" }}>{channel.name.charAt(0)}</span>}
    <span style={{ fontSize: 14 }}>{channel.name}</span>
  </span>;
}
