# Firebase Realtime Database Architecture (`vms-ap`)

## Existing Project Audit
- **Project ID:** `vms-ap`
- **Database Type:** Firebase Realtime Database (`https://vms-ap-default-rtdb.asia-southeast1.firebasedatabase.app`)
- **Existing Path Preserved:** `geography_metadata` (currently holds `East Godavari -> Gopalapuram -> Gopalapuram / Vadalakunta` used by `https://vms-ap.web.app/`).

## Normalized RTDB Paths
- `locations/states/andhra_pradesh`
- `locations/districts/{districtId}`
- `locations/revenueDivisions/{revenueDivisionId}`
- `locations/mandals/{mandalId}`
- `locations/villages/{villageId}`
- `locations/panchayats/{panchayatId}`
- `locations/constituencies/{constituencyId}` (both `assembly` and `parliamentary`)
- `mappings/districtMandals/{districtId}/{mandalId}`
- `mappings/mandalVillages/{mandalId}/{villageId}`
- `mappings/mandalPanchayats/{mandalId}/{panchayatId}`
- `mappings/panchayatVillages/{panchayatId}/{villageId}`
- `mappings/mandalAssemblyConstituencies/{mandalId}/{constituencyId}`
- `mappings/panchayatAssemblyConstituencies/{panchayatId}/{constituencyId}`
- `mappings/mandalParliamentaryConstituencies/{mandalId}/{constituencyId}`
- `mappings/panchayatParliamentaryConstituencies/{panchayatId}/{constituencyId}`
- `vms/panchayatProfiles/{panchayatId}`
- `vms/panchayatGallery/{panchayatId}/{imageId}`
- `vms/notifications/{notificationId}` (Announcements & public notices with Drive attachment refs)
- `vms/newsEvents/{recordId}` (News articles & community/government events with Drive attachment refs)
- `vms/publicContacts/{panchayatId}/{contactId}`
- `vms/panchayatFacilities/{panchayatId}/{facilityId}`
- `publicServices/{serviceId}`
- `governmentSchemes/{schemeId}`
- `grievanceInformation/{channelId}`
- `locations/parts/{villageId}/{partId}`
- `driveFiles/{fileId}` (Google Drive metadata, workflow status, visibility, location IDs)
- `driveFolders/{cacheKey}` (Cached hierarchical Google Drive folder IDs for `VMS-AP/District/Mandal/Village/Part/Category`)
- `fileAuditLogs/{logId}` (Immutable upload, replace, delete, verify, approve, publish audit records)
- `employees/{uid}` (Employee RBAC role & location/department assignments)
- `homepage-data/{districtKey}/{mandalKey}/{panchayatKey}/data` (existing `vms-ap` path preserved)
- `metadata`

## Security Rules Guidance
Do **not** blindly overwrite unrelated rules on `vms-ap`. Inspect the existing RTDB rules in the Firebase Console (`Realtime Database -> Rules`) and merge the `locations`, `mappings`, `metadata`, `employees`, and `admin` blocks from `database/database.rules.json` while preserving `geography_metadata` and any other active nodes.

## Admin Import CLI
Run dry-run validation before writing to Firebase:

```powershell
node scripts/importLocations.mjs --input database/seed/ap-locations-rtdb.json --dry-run
```

To execute a real non-destructive import using a local Firebase Admin SDK service account JSON (never commit the key file):

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS="C:\path\to\vms-ap-service-account.json"
node scripts/importLocations.mjs --input database/seed/ap-locations-rtdb.json --confirm-import
```
