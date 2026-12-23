// CloudFront Function, viewer request, used only while no web dashboard is deployed:
// the bare domain sends visitors to the phone app's browser build.
function handler() {
  return { statusCode: 302, statusDescription: "Found", headers: { location: { value: "/app/" } } };
}
