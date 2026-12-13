<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { extent } from 'd3-array'
import { scaleLinear, scaleTime } from 'd3-scale'
import { line } from 'd3-shape'

import type { ChartColor, ChartPoint } from '@/shared/lib/chart/chartData'

// A line chart of one metric over time. D3 does the maths (scales and the line), Vue draws the SVG.
// Tapping a point shows its value and time above the chart; the newest point shows by default.
const props = withDefaults(
  defineProps<{
    points: ChartPoint[] // oldest first
    from: Date
    to: Date
    label: string
    unit?: string
    digits?: number
    color?: ChartColor // line, points and label dot; defaults to primary
    animateKey?: string // the animation replays when this changes (tank, period), not on a refresh
  }>(),
  { unit: '', digits: 1, color: 'primary', animateKey: '' }
)

// Literal class strings so Tailwind's scanner sees every variant.
const COLOR_CLASSES: Record<ChartColor, { stroke: string; fill: string; dot: string }> = {
  primary: { stroke: 'stroke-primary', fill: 'fill-primary', dot: 'bg-primary' },
  success: { stroke: 'stroke-success', fill: 'fill-success', dot: 'bg-success' },
  warning: { stroke: 'stroke-warning', fill: 'fill-warning', dot: 'bg-warning' },
  danger: { stroke: 'stroke-danger', fill: 'fill-danger', dot: 'bg-danger' },
}
const colors = computed(() => COLOR_CLASSES[props.color])

const { locale } = useI18n()

const WIDTH = 320
const HEIGHT = 160
const MARGIN = { top: 12, right: 12, bottom: 24, left: 40 }
const innerWidth = WIDTH - MARGIN.left - MARGIN.right
const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom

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

const path = computed(
  () =>
    line<ChartPoint>()
      .x(point => x.value(point.time))
      .y(point => y.value(point.value))(props.points) ?? ''
)

const yTicks = computed(() => y.value.ticks(3))
const xTicks = computed(() => x.value.ticks(4))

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
const selected = computed(
  () =>
    props.points.find(point => point.readingId === selectedId.value) ??
    props.points[props.points.length - 1]
)

const valueText = computed(() =>
  selected.value ? `${selected.value.value.toFixed(props.digits)} ${props.unit}`.trim() : ''
)
const timeText = computed(() => (selected.value ? timeFormat.value.format(selected.value.time) : ''))
const authorText = computed(() => selected.value?.author ?? '')
</script>

<template>
  <div>
    <div class="flex items-baseline justify-between gap-s-2">
      <p class="flex items-center gap-s-1 text-caption font-medium text-muted-foreground">
        <span class="size-2 shrink-0 rounded-full" :class="colors.dot" aria-hidden="true" />
        {{ label }}
      </p>
      <p class="text-body font-semibold text-foreground">{{ valueText }}</p>
    </div>
    <p class="text-caption text-muted-foreground [overflow-wrap:anywhere]">
      {{ timeText }} {{ authorText }}
    </p>
    <svg
      class="h-auto w-full"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      role="img"
      :aria-label="label"
    >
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
        <path
          :d="path"
          fill="none"
          pathLength="1"
          :class="['chart-line', colors.stroke]"
          stroke-width="2"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
        <g v-for="point in points" :key="point.readingId" class="chart-dots">
          <circle
            :cx="x(point.time)"
            :cy="y(point.value)"
            r="3.5"
            stroke-width="1.5"
            :class="[
              colors.stroke,
              selected?.readingId === point.readingId ? colors.fill : 'fill-card',
            ]"
          />
          <circle
            :cx="x(point.time)"
            :cy="y(point.value)"
            r="12"
            class="cursor-pointer fill-transparent"
            @click="selectedId = point.readingId"
          />
        </g>
      </g>
    </svg>
  </div>
</template>

<style scoped>
/* The line draws itself left to right; the points fade in once it lands. */
.chart-line {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: chart-draw 0.9s ease-out 0.15s forwards;
}
.chart-dots {
  animation: chart-fade 0.4s ease-out 0.7s both;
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
@media (prefers-reduced-motion: reduce) {
  .chart-line,
  .chart-dots {
    animation: none;
  }
  /* Without the animation the line must be fully drawn, not hidden at its start. */
  .chart-line {
    stroke-dasharray: none;
    stroke-dashoffset: 0;
  }
}
</style>