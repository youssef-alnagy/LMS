/** Explicit, ordered migration registry (globs do not survive bundling). */
import { InitialSchema1796933600463 } from "./1796933600463-InitialSchema";
import { AddPasswordResetTokens1796934127771 } from "./1796934127771-AddPasswordResetTokens";
import { AddCatalogue1796935824875 } from "./1796935824875-AddCatalogue";
import { CategoryNameCaseInsensitive1796936900000 } from "./1796936900000-CategoryNameCaseInsensitive";
import { AddAuditLogs1796936446844 } from "./1796936446844-AddAuditLogs";
import { AddCirculation1796937117374 } from "./1796937117374-AddCirculation";
import { AddBookCoverUrl1796978321589 } from "./1796978321589-AddBookCoverUrl";
import { AddAuthorProfile1796980106730 } from "./1796980106730-AddAuthorProfile";
import { InAppNotificationsDailyMaintenance1797000000000 } from "./1797000000000-InAppNotificationsDailyMaintenance";

export const migrations = [
  InitialSchema1796933600463,
  AddPasswordResetTokens1796934127771,
  AddCatalogue1796935824875,
  CategoryNameCaseInsensitive1796936900000,
  AddAuditLogs1796936446844,
  AddCirculation1796937117374,
  AddBookCoverUrl1796978321589,
  AddAuthorProfile1796980106730,
  InAppNotificationsDailyMaintenance1797000000000,
];
