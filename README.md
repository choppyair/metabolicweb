# Metabolic Research Index

Discover research using bibliographic metadata and scientific classifications.
This release publishes the held research collection and a separate missing-resource
collection for metabolic health, food/nutrition and environment research. Missing
records identify full texts not yet held; a link does not establish that a
destination provides access. Metabolic-health books and individually reviewed
web requests are included too. Web requests appear after an unsuccessful source
acquisition attempt. Unrelated subjects, unreviewed web links, discussion/archive
links, videos and unverified citations are excluded. Partial
indexed sources remain in Held with a coverage note.

Search covers titles, authors, identifiers, descriptions, document types and
classification labels and groups. Text is normalized with Unicode NFKC and
lowercase conversion for matching. Each whitespace-separated query word must
occur as a literal substring; partial words work. Search does not examine full
publication text or dynamically retrieved abstracts. Selected classifications combine with AND.

Suggested classifications identify candidates for review. Confirmed
classifications have been reviewed, but neither status substitutes for reading
and assessing the source. Report study design, included study designs and
underlying study designs are separate groups. Confirmed-only mode removes
suggested classifications from matching, filters and displayed tags. Missing
metadata remains unknown.

Sort by title, identifier or newest publication year, with unknown years last.
Missing also offers Recently added (LIFO), based on recorded request order. Later
requests come first, including later items in the same batch; older entries whose
request dates are unknown follow alphabetically. Publication year is independent
of request order. Use the Book classification to filter missing books.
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

DOI records have an initially collapsed Abstract control. Opening it may send
that DOI to [OpenAlex](https://openalex.org/) to retrieve an abstract. Requests omit credentials and referrer information.
Abstracts are retrieved from the named provider, not generated or included in
the static catalog. Results may be cached in this browser (up to 30 days for
an available abstract, 24 hours for a confirmed miss). A temporary failure is
not a confirmed miss. Both the persistent and in-memory caches retain at most
256 entries (each abstract is limited to 100,000 characters). Storage failures
fall back to memory. At most 32 distinct requests may be queued on a page;
excess requests can be retried. Provider availability and coverage vary.

OpenAlex permits anonymous basic API use and describes its API metadata as
CC0 with permission to store and display it. Its work-attribute documentation
explicitly describes reconstructing the abstract from its inverted index and
notes that plaintext abstracts are not supplied for legal reasons. Original
author or publisher abstract rights may remain; the metadata dedication is
not a blanket copyright waiver for the original work. This site retrieves
abstracts only on request and caches them locally, with no static republication. See its
[API overview](https://help.openalex.org/api/) and
[authentication and limits](https://help.openalex.org/api/authentication/), and
[abstract attribute](https://help.openalex.org/data/works/attributes/#abstract_inverted_index).
Europe PMC, Crossref and Semantic Scholar adapters are staged but inactive;
access and abstract display/cache rights must be verified before enabling one.
An API response alone does not establish permission to reuse an abstract.

The site follows the system light/dark preference. On small screens, expand
“Destinations & filters” to change settings. All controls support keyboard use.
An explicit load error indicates an unavailable or inconsistent release; reload
to request the current page. The site loads only the active collection and
checks its release assets before displaying research metadata.
