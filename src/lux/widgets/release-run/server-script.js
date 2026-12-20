export default function server(data, _options, _input) {
  var buildTag = gs.getProperty('glide.buildtag', '') || '';
  var match = buildTag.match(/glide-([a-z]+)/i);
  data.instanceRelease = match ? match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase() : 'Australia';
  data.buildTag = buildTag;
  data.serverTime = new GlideDateTime().getDisplayValue();
}
