<script setup lang="ts">
import {computed, onMounted, ref } from 'vue'
import Graphic2dBase from "~/components/utils/Graphic2dBase.vue";
import {graphic2dConstants, local2dConstants} from "~/utils/graphic2d.ts";
import {PointerCaptureHandler} from "~/utils/pointerCaptureHandler.ts";
import {simpleTelemetryVelocity, velocityDriftFromPointer} from "~/utils/simpleTelemetryVelocity";

type GrabHandleType = 't' | 'r' | 'v' | 'u' | 'p'

function defaultObjectTransform() {
  return {dx: 10, dz: 10, ry: 0, v: {v: 0, r: 0}, rx: 0, rz: 0}
}

const gridSize = {w: 300, h: 300},
    objectTransform = ref(defaultObjectTransform()),
    telemetryVelocity = computed(() => simpleTelemetryVelocity(objectTransform.value.v.v, objectTransform.value.v.r, {
      x: objectTransform.value.rx, y: objectTransform.value.ry, z: objectTransform.value.rz
    })),
    objectTransformText = computed(() => `translate(${gridSize.w / 2 + objectTransform.value.dx} ${gridSize.h / 2 - objectTransform.value.dz}) rotate(${objectTransform.value.ry})`),
    velocityPath = computed(() => `M0 0H${objectTransform.value.v.v / 5 + 28}`),
    velocityHandlePath = computed(() => `M${objectTransform.value.v.v / 5 + 28} 0a2 2 0 0 0 4 0a2 2 0 0 0-4 0`),
    velocityTransformText = computed(() => `rotate(${objectTransform.value.v.r - 90})`),
    upDotTransformText = computed(() => `rotate(${objectTransform.value.rz})`),
    pitchTransformText = computed(() => `rotate(${objectTransform.value.rx})`),
    tHandle: GrabHandleType = 't',
    rHandle: GrabHandleType = 'r',
    vHandle: GrabHandleType = 'v',
    uHandle: GrabHandleType = 'u',
    pHandle: GrabHandleType = 'p',
    grabbedHandle = ref<GrabHandleType | undefined>(undefined),
    hoverHandle = ref<GrabHandleType | undefined>(undefined),
    graphic = ref<InstanceType<typeof Graphic2dBase> | undefined>(undefined),
    rotateZero = ref<Element | undefined>(undefined),
    moveGrabber = ref<Element | undefined>(undefined),
    rotateGrabber = ref<Element | undefined>(undefined),
    velocityGrabber = ref<Element | undefined>(undefined),
    upDotZero = ref<Element | undefined>(undefined),
    upDotGrabber = ref<Element | undefined>(undefined),
    pitchZero = ref<Element | undefined>(undefined),
    pitchGrabber = ref<Element | undefined>(undefined),
    currentTab = ref<0 | 1 | 2 | 3>(0),
    numberFormat = ref<Intl.NumberFormat | undefined>(undefined)

abstract class PointerHandler extends PointerCaptureHandler {

  protected constructor(
      el: Element,
      refEl: Element,
      dX: number,
      dY: number,
      private readonly handleValue: GrabHandleType
  ) {
    super(el, refEl, dX, dY)
  }

  protected enterCapture(): void {
    grabbedHandle.value = this.handleValue;
  }

  protected exitCapture() {
    grabbedHandle.value = undefined
  }
}

class MoveHandler extends PointerHandler {
  constructor(grabber: Element, zero: Element) {
    const width = grabber.getAttribute('width');
    const height = grabber.getAttribute('height');
    if (!width || !height) {
      throw new Error('Broken template, missing size attributes on grabber element')
    }
    super(grabber, zero, parseInt(width, 10) / 2, parseInt(height, 10) / 2, tHandle)
    grabber.addEventListener('mouseover', () => hoverHandle.value = tHandle)
    grabber.addEventListener('mouseout', () => hoverHandle.value = undefined)
  }

  private clamp(value: number, size: number): number {
    const halfSize = size / 2
    return Math.max(-halfSize, Math.min(halfSize, value))
  }

  protected applyPosition(x: number, y: number): void {
    objectTransform.value.dx = this.clamp(x, this.width)
    objectTransform.value.dz = this.clamp(-y, this.height)
  }
}

class RotationHandler extends PointerHandler {
  constructor(grabber: Element, zero: Element) {
    const width = grabber.getAttribute('width');
    const height = grabber.getAttribute('height');
    if (!width || !height) {
      throw new Error('Broken template, missing size attributes on grabber element')
    }
    super(grabber, zero, parseInt(width, 10) / 2, parseInt(height, 10) / 2, rHandle);
    grabber.addEventListener('mouseover', () => hoverHandle.value = rHandle)
    grabber.addEventListener('mouseout', () => hoverHandle.value = undefined)
  }

  protected applyPosition(x: number, y: number): void {
    const ry = (Math.atan2(y, x) * 180 / Math.PI) + 45 + 360;
    objectTransform.value.ry = ry - 360 * Math.floor(ry / 360)
  }
}

class VelocityHandler extends PointerHandler {
  constructor(grabber: Element, zero: Element) {
    const width = grabber.getAttribute('width');
    const height = grabber.getAttribute('height');
    if (!width || !height) {
      throw new Error('Broken template, missing size attributes on grabber element')
    }
    super(grabber, zero, parseInt(width, 10) / 2, parseInt(height, 10) / 2, vHandle);
    grabber.addEventListener('mouseover', () => hoverHandle.value = vHandle)
    grabber.addEventListener('mouseout', () => hoverHandle.value = undefined)
  }

  protected applyPosition(x: number, y: number): void {
    objectTransform.value.v.v = Math.min(200, Math.max(0, (Math.sqrt(x * x + y * y) - 28) * 5))
    objectTransform.value.v.r = velocityDriftFromPointer(x, y, objectTransform.value.ry)
  }
}

class UpDotHandler extends PointerHandler {
  constructor(grabber: Element, zero: Element) {
    const width = grabber.getAttribute('width');
    const height = grabber.getAttribute('height');
    if (!width || !height) {
      throw new Error('Broken template, missing size attributes on grabber element')
    }
    super(grabber, zero, parseInt(width, 10) / 2, parseInt(height, 10) / 2, uHandle);
    grabber.addEventListener('mouseover', () => hoverHandle.value = uHandle)
    grabber.addEventListener('mouseout', () => hoverHandle.value = undefined)
  }

  protected applyPosition(x: number, y: number): void {
    const r = Math.atan2(y, x) * 180 / Math.PI;
    objectTransform.value.rz = r - 360 * Math.floor(r / 360)
  }
}

class PitchHandler extends PointerHandler {
  constructor(grabber: Element, zero: Element) {
    const width = grabber.getAttribute('width');
    const height = grabber.getAttribute('height');
    if (!width || !height) {
      throw new Error('Broken template, missing size attributes on grabber element')
    }
    super(grabber, zero, parseInt(width, 10) / 2, parseInt(height, 10) / 2, pHandle);
    grabber.addEventListener('mouseover', () => hoverHandle.value = pHandle)
    grabber.addEventListener('mouseout', () => hoverHandle.value = undefined)
  }

  protected applyPosition(x: number, y: number): void {
    const r = Math.atan2(y, x) * 180 / Math.PI;
    objectTransform.value.rx = r - 360 * Math.floor(r / 360)
  }
}

function tabButtonClass(i: 0 | 1 | 2 | 3): string[] {
  if (currentTab.value === i) {
    return [
      'bg-gray-800',
      'active'
    ]
  }
  return [
    'bg-black',
    'hover:bg-gray-800'
  ]
}

function angleClampHalf(i: number, max: number) {
  return (i > (max / 2)) ? (i - max) : i
}

function toRadians(a: number): number {
  return a * Math.PI / 180;
}

function format(n: number): string {
  return numberFormat.value?.format(n) ?? ''
}

onMounted(() => {
  moveGrabber.value && graphic.value?.systemZero && new MoveHandler(moveGrabber.value, graphic.value.systemZero)
  rotateGrabber.value && rotateZero.value && new RotationHandler(rotateGrabber.value, rotateZero.value)
  velocityGrabber.value && rotateZero.value && new VelocityHandler(velocityGrabber.value, rotateZero.value)
  upDotGrabber.value && upDotZero.value && new UpDotHandler(upDotGrabber.value, upDotZero.value)
  pitchGrabber.value && pitchZero.value && new PitchHandler(pitchGrabber.value, pitchZero.value)
  numberFormat.value = new Intl.NumberFormat(navigator.languages ?? navigator.language ?? 'en-US')
})
</script>

<template>
  <UAlert title="" color="primary" variant="subtle" class="not-prose border"
          :ui="{ description: 'text-sm leading-6 text-toned' }" tabindex="0">
    <template #description>
      <p class="text-muted mb-3">
        This demo shows the computed values depending on your adjustments.
        It assumes horizontal world velocity and uses the same velocity at the vehicle's position and center of
        mass. In game, rotation around an offset center of mass can make the local velocity differ.
      </p>
      <div class="flex flex-row gap-2">
        <div class="flex-1">
          <div class="flex flex-row button-group">
            <button type="button" class="py-2 px-3 border border-gray-500 rounded-tl-lg" :class="tabButtonClass(0)"
                    @click="currentTab = 0">Speed / Heading
            </button>
            <button type="button" class="py-2 px-3 border border-gray-500" :class="tabButtonClass(1)"
                    @click="currentTab = 1">Drift / Local
            </button>
            <button type="button" class="py-2 px-3 border border-gray-500" :class="tabButtonClass(2)"
                    @click="currentTab = 2">Global / Compass
            </button>
            <button type="button" class="py-2 px-3 border border-gray-500 rounded-tr-lg" :class="tabButtonClass(3)"
                    @click="currentTab = 3">Euler / Lookat
            </button>
          </div>
          <div class="rounded-b-lg rounded-tr-lg border border-gray-500 mb-3 p-5 panels">
            <div v-if="currentTab === 0" class="flex flex-row gap-2 flex-start">
              <div class="flex flex-row gap-2">
                <div class="flex flex-col rounded-md border border-primary">
                  <div class="px-2 py-1 border-b border-primary font-bold">Velocity magnitude</div>
                  <div class="px-2 py-1 text-right">{{ format(Math.floor(objectTransform.v.v * 100)) }}</div>
                </div>
                <div class="flex flex-col rounded-md border border-primary">
                  <div class="px-2 py-1 border-b border-primary font-bold">Global Y-axis</div>
                  <div class="px-2 py-1 text-right">{{ format(telemetryVelocity.heading) }}</div>
                </div>
                <div class="flex flex-col rounded-md border border-primary">
                  <div class="px-2 py-1 border-b border-primary font-bold">Up Dot Vector</div>
                  <div class="px-2 py-1 text-right">
                    {{ telemetryVelocity.upDot }}
                  </div>
                </div>
              </div>
            </div>
            <div v-if="currentTab === 1" class="flex flex-row gap-2 flex-start">
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold">Drift angle</div>
                <div class="px-2 py-1 text-right">{{ format(telemetryVelocity.drift) }}</div>
              </div>
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="local2dConstants.xClass">Local X</div>
                <div class="px-2 py-1 text-right">{{
                    format(Math.floor(telemetryVelocity.local.x * 100))
                  }}
                </div>
              </div>
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="local2dConstants.yClass">Local Y</div>
                <div class="px-2 py-1 text-right">{{ format(Math.floor(telemetryVelocity.local.y * 100)) }}</div>
              </div>
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="local2dConstants.zClass">Local Z</div>
                <div class="px-2 py-1 text-right">{{
                    format(Math.floor(telemetryVelocity.local.z * 100))
                  }}
                </div>
              </div>
            </div>
            <div v-if="currentTab === 2" class="flex flex-row gap-2 flex-start">
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="graphic2dConstants.xClass">Global X</div>
                <div class="px-2 py-1 text-right">{{ format(Math.floor(telemetryVelocity.global.x * 100)) }}</div>
              </div>
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="graphic2dConstants.yClass">Global Y</div>
                <div class="px-2 py-1 text-right">{{ format(Math.floor(telemetryVelocity.global.y * 100)) }}</div>
              </div>
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="graphic2dConstants.zClass">Global Z</div>
                <div class="px-2 py-1 text-right">{{ format(Math.floor(telemetryVelocity.global.z * 100)) }}</div>
              </div>
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold">Global compass</div>
                <div class="px-2 py-1 text-right">{{ format(telemetryVelocity.compass) }}</div>
              </div>
            </div>
            <div v-if="currentTab === 3" class="flex flex-row gap-2 flex-start">
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="graphic2dConstants.xClass">Angle X</div>
                <div class="px-2 py-1 text-right">{{ format(angleClampHalf(Math.floor((360 - objectTransform.rx) * 100), 36000)) }}</div>
              </div>
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="graphic2dConstants.yClass">Angle Y</div>
                <div class="px-2 py-1 text-right">{{ format(Math.floor(objectTransform.ry * 100)) }}</div>
              </div>
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="graphic2dConstants.zClass">Angle Z</div>
                <div class="px-2 py-1 text-right">{{ format(angleClampHalf(Math.floor((360 - objectTransform.rz) * 100), 36000)) }}</div>
              </div>
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="graphic2dConstants.xClass">Lookat X</div>
                <div class="px-2 py-1 text-right">{{ format(Math.floor(Math.sin(toRadians(objectTransform.ry)) * Math.cos(toRadians(360 - objectTransform.rx)) * 10000)) }}</div>
              </div>
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="graphic2dConstants.yClass">Lookat Y</div>
                <div class="px-2 py-1 text-right">{{ format(Math.floor(Math.sin(toRadians(360 - objectTransform.rx)) * -10000)) }}</div>
              </div>
              <div class="flex flex-col rounded-md border border-primary">
                <div class="px-2 py-1 border-b border-primary font-bold" :class="graphic2dConstants.zClass">Lookat Z</div>
                <div class="px-2 py-1 text-right">{{ format(Math.floor(Math.cos(toRadians(objectTransform.ry)) * Math.cos(toRadians(360 - objectTransform.rx)) * 10000)) }}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="w-[64px] flex flex-col gap-2">
          <div>
            <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"
                 class="w-full h-auto select-none" aria-hidden="true">
              <text x="0" y="10" :fill="graphic2dConstants.zColor" class="font-serif text-xl">z</text>
              <g transform="translate(32 32)">
                <rect ref="upDotZero" data-testid="roll-origin"/>
                <circle cx="0" cy="0" r="25" fill="none" stroke="white" stroke-dasharray="4 8"/>
                <path
                    d="M-8 0l6-10h4l6 10v4h-16zM-16 2a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2zM10 2a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2zM-10 3.5l2-3v3l-2 3zM8 .5l2 3v3l-2-3z"
                    fill="purple" :transform="upDotTransformText"/>
                <g :transform="upDotTransformText">
                  <rect x="0" y="-7" width="10" height="14" fill="transparent"/>
                  <g transform="translate(25 0)">
                    <circle cx="0" cy="0" r="4" :stroke="grabbedHandle === uHandle ? 'white' : 'aquamarine'"
                            stroke-width="2"
                            :fill="hoverHandle === uHandle && !grabbedHandle ? 'white' : 'none'"/>
                    <rect x="-7" y="-7" width="14" height="14" fill="transparent"
                          ref="upDotGrabber" data-testid="roll-handle" :class="grabbedHandle === vHandle ? 'cursor-grab' : 'cursor-move'"/>
                  </g>
                </g>
              </g>
            </svg>
          </div>
          <div>
            <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"
                 class="w-full h-auto select-none" aria-hidden="true">
              <text x="0" y="10" :fill="graphic2dConstants.xColor" class="font-serif text-xl">x</text>
              <g transform="translate(32 32)">
                <rect ref="pitchZero" data-testid="pitch-origin"/>
                <circle cx="0" cy="0" r="25" fill="none" stroke="white" stroke-dasharray="4 8"/>
                <path
                    d="M-16 4v-4l2-10l30 10v4M-14 0a6 6 0 0 1 0 12a6 6 0 0 1 0-12M14 0a6 6 0 0 1 0 12a6 6 0 0 1 0-12"
                    fill="purple" :transform="pitchTransformText"/>
                <g :transform="pitchTransformText">
                  <rect x="0" y="-7" width="10" height="14" fill="transparent"/>
                  <g transform="translate(25 0)">
                    <circle cx="0" cy="0" r="4" :stroke="grabbedHandle === pHandle ? 'white' : 'aquamarine'"
                            stroke-width="2"
                            :fill="hoverHandle === pHandle && !grabbedHandle ? 'white' : 'none'"/>
                    <rect x="-7" y="-7" width="14" height="14" fill="transparent"
                          ref="pitchGrabber" data-testid="pitch-handle" :class="grabbedHandle === pHandle ? 'cursor-grab' : 'cursor-move'"/>
                  </g>
                </g>
              </g>
            </svg>
          </div>
          <button type="button" class="py-1 px-2 border border-gray-500 rounded-lg hover:bg-gray-800"
                  @click="objectTransform = defaultObjectTransform()">Reset</button>
        </div>
      </div>
      <div class="flex flex-col items-center">
        <Graphic2dBase ref="graphic" :width="gridSize.w" :height="gridSize.h" :showGraduations="true" class="max-w-xl">
          <g xmlns="http://www.w3.org/2000/svg" :transform="objectTransformText">
            <rect x="0" y="0" width="0" height="0" fill="transparent" ref="rotateZero" data-testid="vehicle-origin"/>
            <g stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round">
              <path d="M0 0h20l-5 5m0-10l5 5" :stroke="local2dConstants.xColor"/>
              <path d="M0 0v-20l-5 5m10 0l-5 -5" :stroke="local2dConstants.zColor"/>
            </g>
            <path
                d="M-4 6v-12a2 2 0 0 1 2-2h4a2 2 0 0 12 2v12a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2zM-1-.707v4a1 1 0 0 0 2 0v-4l.5.5a1 1 0 0 0 1.414-1.414l-2.914-2.914l-2.914 2.914a1 1 0 0 0 1.414 1.414zM-8 9v-4a1 1 0 0 1 1-1h1a1 1 0 0 1  1 1v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1zM-8-5v-4a1 1 0 0 1 1-1h1a1 1 0 0 1  1 1v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1zM5 9v-4a1 1 0 0 1 1-1h1a1 1 0 0 1  1 1v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1zM5-5v-4a1 1 0 0 1 1-1h1a1 1 0 0 1  1 1v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1z"
                :fill="grabbedHandle === tHandle ? 'pink' : 'purple'"
                :stroke="hoverHandle === tHandle && !grabbedHandle ? 'pink' : 'none'" :stroke-width="1"/>
            <path
                d="M-1-.707v4a1 1 0 0 0 2 0v-4l.5.5a1 1 0 0 0 1.414-1.414l-2.914-2.914l-2.914 2.914a1 1 0 0 0 1.414 1.414z"
                fill="orange"/>
            <path
                d="M10.607 -18.371A21.213 21.213 0 0 1 18.371 -10.607M10.607 -18.371l4-.75M10.607 -18.371l0 3.5M18.371 -10.607l.75-4M18.371 -10.607l-3.5 0"
                :stroke="grabbedHandle === rHandle ? 'white' : 'aquamarine'"
                :stroke-width="hoverHandle === rHandle && !grabbedHandle ? 2 : 1"/>
            <g :transform="velocityTransformText">
              <path :d="velocityPath" :stroke="grabbedHandle === vHandle ? 'blue' : 'lightblue'" stroke-width="1"/>
              <path :d="velocityHandlePath" :stroke="grabbedHandle === vHandle ? 'white' : 'lightgray'" stroke-width="1"
                    :fill="hoverHandle === vHandle && !grabbedHandle ? 'white' : 'none'"/>
            </g>
            <circle cx="0" cy="0" r="1" :fill="local2dConstants.yColor"/>
            <rect fill="transparent" x="-10" y="-10" width="20" height="20" ref="moveGrabber" data-testid="move-handle"
                  :class="grabbedHandle === tHandle ? 'cursor-grab' : 'cursor-move'"/>
            <rect fill="transparent" x="10" y="-20" width="10" height="10" ref="rotateGrabber" data-testid="rotation-handle"
                  :class="grabbedHandle === rHandle ? 'cursor-grab' : 'cursor-move'"/>
            <g :transform="velocityTransformText">
              <rect x="0" y="-5" :width="objectTransform.v.v / 5 + 25" height="10" visibility="hidden"/>
              <rect fill="transparent" :x="objectTransform.v.v / 5 + 25" y="-5" width="10" height="10"
                    ref="velocityGrabber" data-testid="velocity-handle" :class="grabbedHandle === vHandle ? 'cursor-grab' : 'cursor-move'"/>
            </g>
          </g>
        </Graphic2dBase>
      </div>
    </template>
  </UAlert>
</template>

<style scoped lang="css">
.button-group button:not(:first-child) {
  margin-left: -1px;
}

.button-group button:focus {
  z-index: 2;
}

.button-group .active:not(:first-child) {
  z-index: 1;
}

.panels {
  margin-top: -1px;
}
</style>