// What depends on the build is added to app.json here.
// EXPO_BASE_URL=/app makes the browser build work from that folder of a site instead of its root.
module.exports = ({ config }) => {
  const baseUrl = process.env.EXPO_BASE_URL;
  return baseUrl ? { ...config, experiments: { ...config.experiments, baseUrl } } : config;
};
