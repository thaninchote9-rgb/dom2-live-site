"use client";

import { useState } from "react";
import Image from "next/image";

export function Photo({ src, eager = false, alt = "", article = false }) {
  const [failed, setFailed] = useState(null);
  if (!src || failed === src) return <span className="d-missing" aria-label={alt} role="img"/>;
  return <Image src={src} alt={alt} unoptimized {...(article ? { width: 800, height: 600 } : { fill: true })}
    loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} onError={() => setFailed(src)}/>;
}
