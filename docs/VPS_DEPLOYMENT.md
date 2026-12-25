# VPS runtime

Use the standalone Docker image built with existing locked dependencies. Set `VPN_BACKEND_URL` and `SITE_YOUTUBE_API_URL` to the private backend and configure the matching `VPN_SITE_SECRET` at runtime. Keep ports private behind the trusted proxy.

Set `TRUST_PROXY_HEADERS=1` only when that proxy replaces client-supplied forwarded IP headers. Outside Vercel the site ignores `x-vercel-forwarded-for`; this prevents an arbitrary header from overriding the IP used for VPN abuse limits.

## Homepage sources

The YouTube channel ID is in `lib/youtube-channel.js`. The site reads all public Videos, Live and Shorts tabs. The 120-second server cache refreshes on demand. The existing scheduled workflow named `Sync YouTube Shorts` also reconciles all three tabs and their older pages into `lib/home-media.js` as a public fallback. Keep this workflow name in sync with the deployment trigger. Private or unlisted administrator links must never be written into this file.

The YouTube admin API supplies the current manual video and the previous three. Manual titles and episode dates take precedence for duplicate IDs. An explicit main selection wins on its Moscow calendar day. Afterwards a new broadcast or newer upload can take over. A 404 or 410 from both oEmbed and the thumbnail service hides an unavailable manual link without changing the database. The public channel is resolved independently.
