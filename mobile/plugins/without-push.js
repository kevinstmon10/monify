// expo-notifications agrega `aps-environment` (push remoto). Monify solo usa notificaciones
// locales, y un equipo personal (Apple ID gratuito) no puede firmar apps con push.
const { withEntitlementsPlist } = require("expo/config-plugins");

module.exports = (config) =>
  withEntitlementsPlist(config, (c) => {
    delete c.modResults["aps-environment"];
    return c;
  });
