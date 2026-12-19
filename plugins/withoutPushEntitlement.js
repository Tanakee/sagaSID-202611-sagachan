// expo-notifications はリモートプッシュ用の entitlement (aps-environment) を追加するが、
// このアプリはローカル通知しか使わない。無料の個人チーム（Personal Team）は
// Push Notifications に対応しておらず署名に失敗するため、ここで取り除く。
// ローカル通知はこの entitlement がなくても動く。
const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = function withoutPushEntitlement(config) {
  return withEntitlementsPlist(config, (cfg) => {
    delete cfg.modResults['aps-environment'];
    return cfg;
  });
};
