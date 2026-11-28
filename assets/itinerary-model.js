/* Optional place hierarchy is a view of the canonical, chronological timeline.
   No grouping operation rewrites stops, identifiers or saved trip data. */
'use strict';
const ItineraryModel = (() => {
 const text = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
 const key = value => text(value).toLocaleLowerCase('en');
 const same = (a, b) => !!key(a) && key(a) === key(b);
 function metadata(stop) {
  return { area:text(stop && stop.area), subarea:text(stop && stop.subarea) };
 }
 function coordinates(stop) {
  if (!stop || !Number.isFinite(stop.lat) || !Number.isFinite(stop.lon)) return null;
  return stop.lat >= -90 && stop.lat <= 90 && stop.lon >= -180 && stop.lon <= 180 ? [stop.lat, stop.lon] : null;
 }
 function safeURL(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value.trim())) return '';
  try { const url = new URL(value.trim()); return /^https?:$/.test(url.protocol) ? url.href : ''; } catch (e) { return ''; }
 }
 function directions(stop) {
  if (!stop) return '';
  const explicit = safeURL(stop.directionsUrl) || safeURL(stop.mapUrl);
  if (explicit) return explicit;
  const query = text(stop.placeQuery), point = coordinates(stop);
  return query || point ? 'https://www.google.com/maps/search/' + encodeURIComponent(query || point.join(',')) : '';
 }
 function groupDay(day) {
  const groups = [];
  const stops = day && Array.isArray(day.timeline) ? day.timeline : [];
  stops.forEach((stop, index) => {
   const {area, subarea} = metadata(stop), entry = {stop, index};
   let group = groups[groups.length - 1];
   if (!group || key(group.area) !== key(area)) {
    group = {area, source:area ? 'explicit' : '', entries:[], subgroups:[]};
    groups.push(group);
   }
   group.entries.push(entry);
   let subgroup = group.subgroups[group.subgroups.length - 1];
   if (!subgroup || key(subgroup.subarea) !== key(subarea)) {
    subgroup = {subarea, entries:[]}; group.subgroups.push(subgroup);
   }
   subgroup.entries.push(entry);
  });
  return groups;
 }
 function locationLabel(stop, context = {}) {
  const location = text(stop && stop.location), value = location || text(stop && stop.placeQuery);
  const label = key(stop && stop.label);
  // A map search often repeats the stop title with a country or town suffix.
  // It remains in the saved data and Directions, not as redundant row copy.
  if (!location && label && key(value).includes(label)) return '';
  return [stop && stop.label, context.area, context.subarea].some(label => same(value, label)) ? '' : value;
 }
 function heading(label, entries, parent = '') {
  return !text(label) || same(label, parent) || (entries.length === 1 && same(label, entries[0].stop.label)) ? '' : text(label);
 }
 return Object.freeze({metadata, coordinates, directions, groupDay, locationLabel, heading});
})();
if (typeof module !== 'undefined' && module.exports) module.exports = ItineraryModel;
