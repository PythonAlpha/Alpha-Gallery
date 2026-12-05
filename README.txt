ALPHA GALLERY
ONE UNIVERSE. EVERY MEMORY. UNLIMITED POSSIBILITIES.

CONTENTS
- index.html       Application structure
- style.css        Responsive black/red/purple interface
- script.js        Gallery, import, viewer, filters, dates and MSE player
- data.js          IndexedDB data layer
- DATE_METADATA_FORMAT.txt  Manual date-import syntax

RUN
1. Extract every file directly into the root of a GitHub repository.
2. Enable GitHub Pages for the repository (Settings > Pages > Deploy from branch).
3. Open the published site in a modern browser.
4. For local development, serve the files from localhost (for example: python -m http.server).
   IndexedDB and some browser APIs behave more reliably on localhost/HTTPS than file://.

FEATURES IMPLEMENTED
- One unified IndexedDB media-record store for local files and external links.
- Photo, video, audio, document, YouTube and segmented-video records.
- Chronological All/Day/Week/Month/Year grouping.
- Search, type filter, date range, favorites, recently added, archive and trash views.
- Custom album records and adding a viewed item to an album.
- Manual date override and text-file date metadata import.
- Local file persistence in IndexedDB (subject to browser quota).
- Lazy thumbnail loading and responsive grid.
- MSE segmented video player for compatible fragmented MP4 media segments.

IMPORTANT SEGMENTED VIDEO LIMITATION
The segmented-video form expects a sequence of compatible MSE media segments, normally fragmented MP4 (fMP4) with a compatible initialization segment/codec/timestamp timeline. The URLs must permit browser CORS requests. The current player appends the supplied media segments in order to one MediaSource/SourceBuffer. If your media has a separate initialization segment, it must be incorporated into the stream preparation pipeline; the init URL is stored as metadata but this starter player does not fetch/append it automatically. Do not supply unrelated complete MP4 files and expect seamless concatenation. Independently encoded MP4 files need to be remuxed/transcoded into a continuous compatible fMP4 stream with correct timestamps, typically using FFmpeg or a server-side media pipeline. For production, use a validated HLS/DASH packaging pipeline or a dedicated backend/streaming origin.

STORAGE
There is no application-level item-count cap. Browser storage is not physically unlimited: quotas vary by device/browser and can be cleared by the user. Local blobs are stored in IndexedDB. Large collections should use external object storage/CDN and store stable URLs/metadata in the gallery. GitHub Pages is static hosting and is not an unlimited media host.

PRIVACY
Local files are stored in this browser's IndexedDB. External media URLs and YouTube embeds contact their respective hosts when opened or loaded. The application does not upload local files to a server. Anyone with access to this browser profile may be able to access the local gallery.

KNOWN LIMITATIONS / NOT YET PRODUCTION COMPLETE
- No cloud sync, account system, multi-device sync, backend or external storage-provider connector.
- No EXIF parser or robust video metadata extraction yet. Filename date parsing and import-time fallback are implemented; manual date overrides take priority.
- No thumbnail generation pipeline for local video/audio/documents. Generic media tiles are used where a thumbnail is unavailable.
- No waveform extraction/visualizer yet.
- No advanced photo zoom/pinch gesture, swipe gesture navigation, batch editing, bulk album management or full-text document indexing.
- Albums currently store item IDs and display their count; a full album contents management screen is a future enhancement.
- Segmented video support is a compatibility-sensitive starter implementation, not a universal arbitrary-MP4 concatenator. It does not implement full seek-map reconstruction, segment duration probing, adaptive bitrate, robust retry scheduling or cross-browser recovery.
- Date metadata import expects whitespace-separated filenames; filenames containing spaces should be renamed or quoted support added before use.
- Browser quota, codec support, CORS, host range/request behavior and device memory affect reliability.

TESTING STATUS
This delivery has not been executed in a real browser/device test lab. The files are supplied as a functional starter implementation, not a claim of passing Android/iOS/desktop QA. Test with representative media and a small sample library before relying on it for important memories. Keep independent backups of original media.
