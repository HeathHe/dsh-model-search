/**
 * dsh-model-search — host half.
 * Pure UI plugin: the official ui-model-selection row is disabled in
 * cordis.patch.yml, and this plugin's client half (generated from that exact
 * component by lib/build.mjs) owns the composer model seat, adding a search
 * box while preserving every official interaction.
 * No host-side behavior for this surface plugin.
 */
function apply() {}
export { apply };
