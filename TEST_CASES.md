# MngWell Mobile — Test Cases

Run the automated tests with:

```bash
npm test
```

The tests use Node's built-in test runner and a small loader (`tests/loader.mjs`) that stubs Expo native modules (`expo-secure-store`, `expo-file-system`, `expo-image-manipulator`, `expo-sharing`). No extra packages are installed.

## Automated coverage (143 tests)

| Area | File | Test cases |
| --- | --- | --- |
| Validation | `tests/validation.test.mjs` | Email accept/reject/length limit; ISO date valid/invalid; action cooldown default and custom windows |
| API client | `tests/apiClient.test.mjs` | GET/POST request build, headers, auth token, JSON/empty/non-JSON responses, error messages, 413, 429 retry-after, 5xx, network error, timeout, FormData via XHR (success, 413, timeout, network error) |
| Documents | `tests/documentsService.test.mjs` | Document mapping (fields, related document IDs, folder names, PDF detection, reminders, defaults), category classification, status (Active/Expiring Soon/Expired/Archived), careOf dedupe, folder mapping, token required, fetch + join, folder CRUD, confirm update, renew with/without title, delete + change listeners |
| Upload / OCR | `tests/uploadService.test.mjs` | MIME detection, small/large/PDF image preparation, OCR field builder, OCR FormData request, document upload FormData fields, custom fields, auto-confirm, already-confirmed skip, confirm failure fallback |
| Dashboard | `tests/dashboardService.test.mjs` | Overview stats, needs-attention priority and days-left urgency ordering, upcoming dates merge/sort/dedupe, new user, partial failure warnings, 401 propagation, document failure, backend status mapping |
| Notifications | `tests/notificationService.test.mjs` | Reminder schedule formatting, channel/status mapping with Pause rule, merge reminders + announcements, dedupe, soonest-expiry-first reminder sorting with undated last and newest-first announcements, descriptions (today/tomorrow/days/missing days), reminders fetch filter/sort, update reminders, send email reminder |
| Reminders local state | `tests/notificationStateStorage.test.mjs` | Empty state, save/read per user, dedupe, 300-item cap, file-name sanitizing, corrupt JSON |
| Plans & billing | `tests/plansService.test.mjs` | Plan normalization (free, premium, disabled, custom, USD, durations, feature filtering, limits), plan selection, Razorpay order/verify payloads, invoice status/payment method/delivery mapping |
| Renewal guidance | `tests/renewalService.test.mjs` | Guide normalization (category, steps, docs, links, checklist, summary), missing data, related document matching for passport/DL/PUC/insurance/vehicle |
| Smart Helper | `tests/assistantService.test.mjs` | Source mapping, blank question rejection, request/headers/body, response normalization and filtering, empty answer error |
| Warranty claims | `tests/warrantyClaimService.test.mjs` | Warranty-context eligibility (including rejecting utility bills and partial-word matches, mapped category fallback), claim statuses, required document/claim IDs, overview fetch, assess/letter trimming, create/update, attachment type/size validation |
| Assets | `tests/assetService.test.mjs` | Asset derivation using raw/formatted vehicle and document numbers, asset categorization, archived/unrelated exclusion, linked-document resolution and self/missing-ID filtering |
| Relationship graph | `tests/recordGraphService.test.mjs` | Edge/group constants, node/edge normalization defaults, missing arrays, link/unlink requests |
| Auth & security | `tests/authAndSecurity.test.mjs` | Signup/login/verify/resend/me/logout/profile/OTP requests, OTP payload trimming, support ticket submit, AI security API calls, AI session store/expire/clear, minimal user normalization, auth session storage/corrupt JSON |
| Conversation history | `tests/conversationSession.test.mjs` | ID/title helpers, reducer new/append/archive/remove/reopen/clear and edge cases |
| Admin | `tests/adminService.test.mjs` | Overview metrics/currency/activity, search threshold, users list/filter/pagination/details/status, invoices list/create/update, plans get/update, guides list/create/update/delete, announcements list/create, WhatsApp status/QR/reconnect/disconnect/test/logs/reminders/run, support list/update, activity logs, settings/profile/password |
| Navigation & localization | `tests/navigationWiring.test.mjs` | Navigator imports resolve, screen components exist, every `navigate/replace/push` target is registered, root routing rules (auth/admin/main), required flow routes, admin routes, Hindi/Marathi dictionary key parity |
| Config & constants | `tests/constants.test.mjs` | All API endpoint paths, parameterized endpoints, base URL/timeout, document/notification/asset/billing/onboarding/dashboard constants |

## Flow checks

1. **Startup**: `RootNavigator` waits for onboarding check, auth restore and splash hold; routes to `AuthNavigator` (Onboarding or Login) when signed out, `AdminNavigator` for admins, `MainNavigator` otherwise.
2. **Auth flow**: Signup -> VerifyEmail (6-digit code, resend cooldown) -> Login -> main app; login handles unverified email by routing to VerifyEmail. Google sign-in polls mobile session endpoint.
3. **Documents flow**: Documents list -> Folders / Folder contents -> Upload (pick/preview/OCR) -> OCR review -> confirm -> Document details; renew, delete, relationship graph and warranty claim links.
4. **Reminders flow**: Notifications list and reminders -> Reminder details -> update schedule/channels -> send email reminder.
5. **Profile flow**: Profile -> Edit profile / Change password / Support / Plans / Plan details / Billing history / Invoice details.
6. **Admin flow**: Overview, Users, Invoices, Support, Settings tabs with their stacked detail/create/edit screens; WhatsApp connection, QR, logs and reminders screens.

## Known issues found while testing

The five targeted issues in this pass are fixed and covered by regression tests. No remaining known issues are recorded here.
