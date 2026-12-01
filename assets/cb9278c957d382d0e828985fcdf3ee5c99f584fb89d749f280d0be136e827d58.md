# Metabolic Research Index

Discover research using bibliographic metadata and scientific classifications.
This release publishes the held research collection. The missing-resource
catalog is not published in this release. When a missing-resource collection is
published, it describes identified works not yet held; a link does not establish
that a destination provides access.

Search covers titles, authors, identifiers, descriptions, document types and
classification labels and groups. Text is normalized with Unicode NFKC and
lowercase conversion for matching. Each whitespace-separated query word must
occur as a literal substring; partial words work. Search does not examine full
publication text. Selected classifications combine with AND.

Suggested classifications identify candidates for review. Confirmed
classifications have been reviewed, but neither status substitutes for reading
and assessing the source. Report study design, included study designs and
underlying study designs are separate groups. Confirmed-only mode removes
suggested classifications from matching, filters and displayed tags. Missing
metadata remains unknown.

Sort by title, identifier or newest publication year, with unknown years last.
Choose 25, 50 or 100 results per page. The address bar preserves search, filters,
sort order and pagination for sharing; classification links use stable IDs.

Destination D opens the DOI resolver, or S opens a known official source for a
work without a DOI. D is enabled by default. I opens the cataloged GitHub source
and is disabled by default. Access is handled by the destination website.
Missing works never show I. Custom destinations apply only to DOI works and
append the DOI to the configured HTTP or HTTPS base URL. They do not establish
whether a work is available there.

Enable, disable, edit or reorder destinations in the sidebar. Drag rows or use
their up/down buttons. Custom labels C1, C2 and onward remain stable after edits
and deletions. Add as many as browser storage permits; resetting restores D and
I and starts numbering again. URLs with credentials, queries, fragments or
unsafe path components are rejected. No destination is contacted until you
intentionally open its link.

Destination preferences stay in this browser and synchronize across tabs. If
persistent storage is unavailable, changes remain for the current page session.
They are never included in shared URLs or transmitted to the catalog operator.
There are no analytics, external runtime dependencies or automatic destination
checks. External links suppress referrer information.

The site follows the system light/dark preference. On small screens, expand
“Destinations & filters” to change settings. All controls support keyboard use.
An explicit load error indicates an unavailable or inconsistent release; reload
to request the current page. The site loads only the active collection and
checks its release assets before displaying research metadata.
