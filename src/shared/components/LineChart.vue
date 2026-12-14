<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { bisector, extent } from 'd3-array'
import { scaleLinear, scaleTime } from 'd3-scale'
import { area, curveMonotoneX, line } from 'd3-shape'

import type { ChartColor, ChartPoint } from '@/shared/lib/chart/chartData'

// A line chart of one metric over time. D3 does the maths (scales, the smooth curve and the area
// under it), Vue draws the SVG. Touching or dragging along the chart, or the arrow keys on the
// focused chart, selects the nearest point; its value and time show above the chart, and the
// newest point is selected by default.
const props = withDefaults(
  defineProps<{
    points: ChartPoint[] // oldest first
    from: Date
    to: Date
    label: string
    unit?: string
    digits?: number
    color?: ChartColor // line, area, points and label dot; defaults to primary
    animateKey?: string // the animation replays when this changes (tank, period), not on a refresh
  }>(),
  { unit: '', digits: 1, color: 'primary', animateKey: '' }
)

// Literal class strings so Tailwind's scanner sees every variant. `text` sets the current color
// that the area gradient uses.
const COLOR_CLASSES: Record<
  ChartColor,
  { stroke: string; fill: string; dot: string; text: string }
> = {
  primary: {
    stroke: 'stroke-primary',
    fill: 'fill-primary',
    dot: 'bg-primary',
    text: 'text-primary',
  },
  'chart-1': {
    stroke: 'stroke-chart-1',
    fill: 'fill-chart-1',
    dot: 'bg-chart-1',
    text: 'text-chart-1',
  },
  'chart-2': {
    stroke: 'stroke-chart-2',
    fill: 'fill-chart-2',
    dot: 'bg-chart-2',
    text: 'text-chart-2',
  },
  'chart-3': {
    stroke: 'stroke-chart-3',
    fill: 'fill-chart-3',
    dot: 'bg-chart-3',
    text: 'text-chart-3',
  },
  'chart-4': {
    stroke: 'stroke-chart-4',
    fill: 'fill-chart-4',
    dot: 'bg-chart-4',
    text: 'text-chart-4',
  },
}
const colors = computed(() => COLOR_CLASSES[props.color])

const { locale } = useI18n()
// Several charts share the dashboard, so the gradient needs an id of its own.
const gradientId = `chart-area-${useId()}`

const WIDTH = 320
const HEIGHT = 160
const MARGIN = { top: 12, right: 12, bottom: 24, left: 40 }
const innerWidth = WIDTH - MARGIN.left - MARGIN.right
const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom
// With more points than this only the selected one is drawn as a point: the line says the rest.
const DOT_LIMIT = 40

const x = computed(() => scaleTime().domain([props.from, props.to]).range([0, innerWidth]))

const y = computed(() => {
  const [min, max] = extent(props.points, point => point.value)
  const low = min ?? 0
  const high = max ?? 1
  // A flat line (one point, or the same value) still needs a range to stand in.
  const pad = low === high ? 1 : (high - low) * 0.15
  return scaleLinear()
    .domain([low - pad, high + pad])
    .nice(3)
    .range([innerHeight, 0])
})

// A monotone curve never overshoots the readings, so the line does not show a value that was
// not measured.
const linePath = computed(
  () =>
    line<ChartPoint>()
      .curve(curveMonotoneX)
      .x(point => x.value(point.time))
      .y(point => y.value(point.value))(props.points) ?? ''
)

const areaPath = computed(() =>
  props.points.length < 2
    ? ''
    : (area<ChartPoint>()
        .curve(curveMonotoneX)
        .x(point => x.value(point.time))
        .y0(innerHeight)
        .y1(point => y.value(point.value))(props.points) ?? '')
)

const yTicks = computed(() => y.value.ticks(3))
const xTicks = computed(() => x.value.ticks(4))
const showAllDots = computed(() => props.points.length <= DOT_LIMIT)

const tag = computed(() => (locale.value === 'bn' ? 'bn-BD-u-nu-latn' : 'en-GB'))
const dayFormat = computed(
  () => new Intl.DateTimeFormat(tag.value, { day: 'numeric', month: 'short' })
)
const timeFormat = computed(
  () =>
    new Intl.DateTimeFormat(tag.value, {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
)

const selectedId = ref<string | null>(null)
// The selected point, or the newest one when nothing is selected or the selection is gone.
const selectedIndex = computed(() => {
  const index = props.points.findIndex(point => point.readingId === selectedId.value)
  return index >= 0 ? index : props.points.length - 1
})
const selected = computed(() => props.points[selectedIndex.value])
const isNewest = computed(() => selectedIndex.value === props.points.length - 1)
const cursorX = computed(() => (selected.value ? x.value(selected.value.time) : 0))
const cursorY = computed(() => (selected.value ? y.value(selected.value.value) : 0))

const valueText = computed(() =>
  selected.value ? `${selected.value.value.toFixed(props.digits)} ${props.unit}`.trim() : ''
)
const timeText = computed(() => (selected.value ? timeFormat.value.format(selected.value.time) : ''))
const authorText = computed(() => selected.value?.author ?? '')

const nearestIndex = bisector<ChartPoint, Date>(point => point.time).center

function selectIndex(index: number): void {
  const point = props.points[Math.min(Math.max(index, 0), props.points.length - 1)]
  if (point) selectedId.value = point.readingId
}

// The touch layer covers the whole plot: the finger position gives a time, and the nearest
// point in time is selected, so no small target has to be hit.
function selectNearest(event: PointerEvent): void {
  if (props.points.length === 0) return
  const box = (event.currentTarget as SVGRectElement).getBoundingClientRect()
  if (box.width === 0) return
  const plotX = ((event.clientX - box.left) / box.width) * innerWidth
  selectIndex(nearestIndex(props.points, x.value.invert(plotX)))
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between gap-s-2">
      <div class="min-w-0">
        <p class="flex items-center gap-s-1 text-caption font-medium text-muted-foreground">
          <span class="size-2 shrink-0 rounded-full" :class="colors.dot" aria-hidden="true" />
          {{ label }}
        </p>
        <p class="text-body font-semibold text-foreground">{{ valueText }}</p>
      </div>
      <div class="shrink-0 text-right text-caption [overflow-wrap:anywhere]">
        <p class="text-muted-foreground">{{ timeText }}</p>
        <p v-if="authorText" class="font-medium text-foreground">{{ authorText }}</p>
      </div>
    </div>
    <svg
      class="chart-svg h-auto w-full"
      :class="colors.text"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      role="group"
      :aria-label="label"
    >
      <defs>
        <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="currentColor" stop-opacity="0.28" />
          <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
        </linearGradient>
      </defs>
      <!-- Keyed on the dataset (tank and period), so the draw-in plays when that changes and not
           when a refresh brings new readings. -->
      <g :key="animateKey" :transform="`translate(${MARGIN.left}, ${MARGIN.top})`">
        <g v-for="tick in yTicks" :key="`y${tick}`">
          <line
            x1="0"
            :x2="innerWidth"
            :y1="y(tick)"
            :y2="y(tick)"
            class="stroke-border"
            stroke-width="1"
          />
          <text
            x="-6"
            :y="y(tick)"
            text-anchor="end"
            dominant-baseline="middle"
            font-size="10"
            class="fill-muted-foreground"
          >
            {{ tick.toFixed(digits) }}
          </text>
        </g>
        <text
          v-for="tick in xTicks"
          :key="`x${tick.getTime()}`"
          :x="x(tick)"
          :y="innerHeight + 16"
          text-anchor="middle"
          font-size="10"
          class="fill-muted-foreground"
        >
          {{ dayFormat.format(tick) }}
        </text>
        <path v-if="areaPath" :d="areaPath" :fill="`url(#${gradientId})`" class="chart-area" />
        <path
          :d="linePath"
          fill="none"
          pathLength="1"
          :class="['chart-line', colors.stroke]"
          stroke-width="2"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
        <g v-if="showAllDots" class="chart-dots">
          <circle
            v-for="point in points"
            :key="point.readingId"
            :cx="x(point.time)"
            :cy="y(point.value)"
            r="3"
            stroke-width="1.5"
            :class="[colors.stroke, 'fill-card']"
          />
        </g>
        <g
          v-if="selected"
          class="chart-cursor"
          :style="{ transform: `translate(${cursorX}px, ${cursorY}px)` }"
        >
          <line
            x1="0"
            x2="0"
            :y1="-cursorY"
            :y2="innerHeight - cursorY"
            class="stroke-border"
            stroke-width="1"
            stroke-dasharray="3 3"
          />
          <circle
            r="9"
            fill-opacity="0.18"
            :class="[colors.fill, { 'chart-halo-pulse': isNewest }]"
          />
          <circle r="4.5" stroke-width="2" :class="[colors.fill, 'stroke-card']" />
        </g>
        <rect
          v-if="points.length > 0"
          :width="innerWidth"
          :height="innerHeight"
          fill="transparent"
          class="chart-touch"
          tabindex="0"
          role="slider"
          :aria-label="label"
          aria-valuemin="1"
          :aria-valuemax="points.length"
          :aria-valuenow="selectedIndex + 1"
          :aria-valuetext="`${valueText}, ${timeText}`"
          @pointerdown="selectNearest"
          @pointermove="selectNearest"
          @keydown.left.prevent="selectIndex(selectedIndex - 1)"
          @keydown.right.prevent="selectIndex(selectedIndex + 1)"
          @keydown.home.prevent="selectIndex(0)"
          @keydown.end.prevent="selectIndex(points.length - 1)"
        />
      </g>
    </svg>
  </div>
</template>

<style scoped>
/* A vertical swipe still scrolls the page; a horizontal drag selects points. */
.chart-svg {
  touch-action: pan-y;
}
.chart-touch:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 1px;
}
/* The line draws itself left to right, then the area and the points fade in. */
.chart-line {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: chart-draw 0.9s ease-out 0.15s forwards;
}
.chart-area {
  animation: chart-fade 0.5s ease-out 0.6s both;
}
.chart-dots {
  animation: chart-fade 0.4s ease-out 0.7s both;
}
.chart-cursor {
  transition: transform 0.18s ease-out;
}
/* The newest point pulses a few times, then rests. */
.chart-halo-pulse {
  transform-box: fill-box;
  transform-origin: center;
  animation: chart-pulse 1.6s ease-out 1s 3;
}
@keyframes chart-draw {
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes chart-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes chart-pulse {
  from {
    opacity: 1;
    transform: scale(0.8);
  }
  to {
    opacity: 0;
    transform: scale(1.9);
  }
}
@media (prefers-reduced-motion: reduce) {
  .chart-line,
  .chart-area,
  .chart-dots,
  .chart-halo-pulse {
    animation: none;
  }
  .chart-cursor {
    transition: none;
  }
  /* Without the animation the line must be fully drawn, not hidden at its start. */
  .chart-line {
    stroke-dasharray: none;
    stroke-dashoffset: 0;
  }
}
</style>