<script setup>
/**
 * "The editor at a glance" (plan 0016 Decision 15): the screenshot with a numbered marker on each
 * area, then a section per area. The titles and texts are the editor's (areas.ts).
 */
import { AREAS } from '../../../editor/src/composables/areas'
import overview from '../../images/editor-overview.jpg'

// Where the areas are, in the screenshot's pixels (x, y, width, height), and each marker's centre.
// A new screenshot needs new numbers.
const SHOT = { width: 1512, height: 801 }
const PLACES = {
  header: { box: [0, 0, 1512, 44], marker: [600, 22] },
  left: { box: [0, 44, 478, 729], marker: [240, 97] },
  table: { box: [478, 44, 616, 729], marker: [522, 66] },
  right: { box: [1094, 44, 418, 729], marker: [1270, 98] },
  helpline: { box: [0, 773, 1512, 28], marker: [1000, 787] },
}

const across = (x) => `${(x / SHOT.width) * 100}%`
const down = (y) => `${(y / SHOT.height) * 100}%`
const boxStyle = ([x, y, width, height]) => ({ left: across(x), top: down(y), width: across(width), height: down(height) })
const markerStyle = ([x, y]) => ({ left: across(x), top: down(y) })
</script>

<template>
  <figure class="ao-shot">
    <img :src="overview" :width="SHOT.width" :height="SHOT.height" alt="The editor, with its five areas numbered" />
    <template v-for="(area, i) in AREAS" :key="area.id">
      <span class="ao-box" :style="boxStyle(PLACES[area.id].box)" />
      <a class="ao-marker" :href="'#' + area.id" :style="markerStyle(PLACES[area.id].marker)" :aria-label="area.title">{{ i + 1 }}</a>
    </template>
  </figure>

  <template v-for="(area, i) in AREAS" :key="area.id">
    <h2 :id="area.id" tabindex="-1">{{ i + 1 }}. {{ area.title }} <a class="header-anchor" :href="'#' + area.id" :aria-label="'Permalink to ' + area.title">&#8203;</a></h2>
    <p>{{ area.text }}</p>
  </template>
</template>

<style scoped>
.ao-shot { position: relative; margin: 24px 0; }
.ao-shot img { display: block; width: 100%; height: auto; }
.ao-box { position: absolute; box-sizing: border-box; border: 1px solid rgba(232, 195, 106, 0.55); pointer-events: none; }
/* --accent and --bg of the editor's theme.css: the same in both appearances, on a dark picture */
.ao-marker {
  position: absolute;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #e8c36a;
  color: #1c1e22;
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  text-decoration: none;
}
/* The picture's own links, not the text's */
.vp-doc .ao-marker, .vp-doc .ao-marker:hover { color: #1c1e22; text-decoration: none; }
</style>
