// Copia MonifyIntents.swift al target de la app y lo agrega a la compilación.
// Los App Intents tienen que estar en el target principal: iOS no los descubre en un pod.
const fs = require("fs");
const path = require("path");
const { withXcodeProject, IOSConfig } = require("expo/config-plugins");

const FILE = "MonifyIntents.swift";

module.exports = (config) =>
  withXcodeProject(config, (c) => {
    const project = c.modResults;
    const name = IOSConfig.XcodeUtils.getProjectName(c.modRequest.projectRoot);
    fs.copyFileSync(path.join(__dirname, FILE), path.join(c.modRequest.platformProjectRoot, name, FILE));
    const filepath = `${name}/${FILE}`;
    if (!project.hasFile(filepath)) IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath, groupName: name, project });
    return c;
  });
