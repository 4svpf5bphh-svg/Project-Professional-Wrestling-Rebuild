# Retained wrestler portrait review

The [worklist](FINAL-RETAINED-WORKLIST.csv) covers all 94 stable IDs. Super Crazy was integrated at `4a58527a9414b6663d44fd844662cb54431b2b6d`. This checkpoint adds licensed, individually cropped WebPs for BDE, Fuwa-chan and Zak Knight. The [integration receipt](RETAINED-PORTRAIT-INTEGRATION.json) records the archived source and packaged asset checksums, crop and attribution. The [licensed contact sheet](contact-sheets/final-retained.webp) shows all four public-branch overlays for this slate.

Another 34 WWE and AEW photos were retrieved, checked against their published identities or ring names and cropped for the private beta. Their public reuse terms could not be verified. GitHub reports that this repository is public. Worklist status `PRIVATE_BETA_READY` identifies those rows and includes the official page and exact image URL. The private overlay patch and consolidated 94-slot contact sheet were prepared in the Cloud workspace outside the public checkout. Transfer them through an owner-controlled private destination. Keep the separate 18 owner approvals and their archive under the [private import handover](FINAL-OWNER-IMPORT.md).

The remaining 56 wrestlers still require suitable images. The worklist preserves identity, known alias, source and the next sourcing step. Thirty-five have promoting-site leads blocked by the Cloud proxy. The other 21 have a mix of unsuccessful profile lookups, incomplete solo-photo evidence and secondary sources worth checking. Keanu Carver's WWE profile returned HTTP 403 from the site. Cagematch returned HTTP 307 without a usable redirect or profile.

| Blocked host | Verified dependency |
| --- | --- |
| `cmll-media.timekast.com` | CMLL roster art for 16 retained wrestlers, including Shoma Kato |
| `ds8qsozpt6l3b.cloudfront.net` | Redirect destination for TNA profile photographs |
| `app.njpw1972.com` | NJPW's official roster API used by its English profiles page |
| `www.njpw.co.jp` | WordPress image host referenced by the NJPW English roster frontend |
| `wwr-stardom.com` | STARDOM profile pages, some with alternate names still to confirm |
| `commons.wikimedia.org`, `upload.wikimedia.org`, `en.wikipedia.org` | Licence evidence, image originals and alternate-name leads |
| `noah.co.jp` | Candidate promotion source for AMAKUSA and Muhammad Yone |
| `www.nationalwrestlingalliance.com` | Candidate promotion source for NWA free agents |
| `www.ringofhonor.com` | Candidate promotion source for former AEW/ROH wrestlers |

The selected Cloud instance used the latest published configuration. Its exact-host allowlist let the promotion pages load while excluding the API, image and source subdomains above. The in-chat change request expired without applying. Add the exact hosts in the running environment before retrying. Wikimedia page and image subdomains require separate grants under an exact-host policy.

Use the existing portrait pipeline to decode and crop newly retrieved files, compare final hashes against the overlay registry and add exact stable-ID mappings and attribution. Use the archived source hashes and updated worklist to resume. Preserve the original 194 overlays and the separate 18 private approvals. Keep unverified rights assets in the private beta until the owner resolves their reuse or supplies replacements.
