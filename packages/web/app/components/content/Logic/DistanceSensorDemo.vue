<script setup lang="ts">
import {computed, onMounted, type Ref, ref} from 'vue'
import DistanceDimension from '~/components/utils/DistanceDimension.vue'
import Graphic2dBase from "~/components/utils/Graphic2dBase.vue";
import {dimensionOffset, distanceSensor, sensorSignal} from '~/utils/distanceSensor'
import {local2dConstants} from "~/utils/graphic2d.ts";
import {PointerCaptureHandler} from "~/utils/pointerCaptureHandler.ts";

type GrabHandleType = 't' | 'r' | 's' | 'y'
type Transform = { dx: number, dz: number, ry: number }

function defaultObjectTransform(): Transform {
  return {dx: 10, dz: 10, ry: 0}
}

function defaultSensorTransform(): Transform {
  return {dx: -10, dz: -10, ry: 0}
}

const gridSize = {w: 300, h: 300},
    objectTransform = ref(defaultObjectTransform()),
    sensorTransform = ref(defaultSensorTransform()),
    objectTransformText = computed(() => `translate(${gridSize.w / 2 + objectTransform.value.dx} ${gridSize.h / 2 - objectTransform.value.dz}) rotate(${objectTransform.value.ry})`),
    sensorTransformText = computed(() => `translate(${gridSize.w / 2 + sensorTransform.value.dx} ${gridSize.h / 2 - sensorTransform.value.dz}) rotate(${sensorTransform.value.ry})`),
    tHandle: GrabHandleType = 't',
    rHandle: GrabHandleType = 'r',
    sHandle: GrabHandleType = 's',
    yHandle: GrabHandleType = 'y',
    global = ref<boolean>(false),
    distanceResult = computed(() => distanceSensor(objectTransform.value, sensorTransform.value, global.value)),
    dimensionAngle = computed(() => global.value ? 0 : sensorTransform.value.ry),
    projection = computed(() => {
      const radians = dimensionAngle.value * Math.PI / 180
      return {
        x: gridSize.w / 2 + sensorTransform.value.dx + distanceResult.value.dX * Math.cos(radians),
        y: gridSize.h / 2 - sensorTransform.value.dz + distanceResult.value.dX * Math.sin(radians),
      }
    }),
    dimensionOffsets = computed(() => {
      const radians = dimensionAngle.value * Math.PI / 180
      const xDirection = distanceResult.value.dX < 0 ? -1 : 1
      const zDirection = distanceResult.value.dZ < 0 ? -1 : 1
      const start = {x: gridSize.w / 2 + sensorTransform.value.dx, y: gridSize.h / 2 - sensorTransform.value.dz}
      const end = {x: gridSize.w / 2 + objectTransform.value.dx, y: gridSize.h / 2 - objectTransform.value.dz}
      return {
        x: dimensionOffset(start, projection.value, {
          x: -18 * zDirection * Math.sin(radians),
          y: 18 * zDirection * Math.cos(radians)
        }, gridSize.w, gridSize.h),
        z: dimensionOffset(projection.value, end, {
          x: 18 * xDirection * Math.cos(radians),
          y: 18 * xDirection * Math.sin(radians)
        }, gridSize.w, gridSize.h),
      }
    }),
    grabbedHandle = ref<GrabHandleType | undefined>(undefined),
    hoverHandle = ref<GrabHandleType | undefined>(undefined),
    graphic = ref<InstanceType<typeof Graphic2dBase> | undefined>(undefined),
    rotateZero = ref<Element | undefined>(undefined),
    moveGrabber = ref<Element | undefined>(undefined),
    rotateGrabber = ref<Element | undefined>(undefined),
    rotateZero1 = ref<Element | undefined>(undefined),
    moveGrabber1 = ref<Element | undefined>(undefined),
    rotateGrabber1 = ref<Element | undefined>(undefined),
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
  constructor(grabber: Element, zero: Element, handleValue: GrabHandleType, private target: Ref<Transform>) {
    const width = grabber.getAttribute('width');
    const height = grabber.getAttribute('height');
    if (!width || !height) {
      throw new Error('Broken template, missing size attributes on grabber element')
    }
    super(grabber, zero, parseInt(width, 10) / 2, parseInt(height, 10) / 2, handleValue)
    grabber.addEventListener('mouseover', () => hoverHandle.value = handleValue)
    grabber.addEventListener('mouseout', () => hoverHandle.value = undefined)
  }

  private clamp(value: number, size: number): number {
    const halfSize = size / 2
    return Math.max(-halfSize, Math.min(halfSize, value))
  }

  protected applyPosition(x: number, y: number): void {
    this.target.value.dx = this.clamp(x, this.width)
    this.target.value.dz = this.clamp(-y, this.height)
  }
}

class RotationHandler extends PointerHandler {
  constructor(grabber: Element, zero: Element, handleValue: GrabHandleType, private target: Ref<Transform>) {
    const width = grabber.getAttribute('width');
    const height = grabber.getAttribute('height');
    if (!width || !height) {
      throw new Error('Broken template, missing size attributes on grabber element')
    }
    super(grabber, zero, parseInt(width, 10) / 2, parseInt(height, 10) / 2, handleValue);
    grabber.addEventListener('mouseover', () => hoverHandle.value = handleValue)
    grabber.addEventListener('mouseout', () => hoverHandle.value = undefined)
  }

  protected applyPosition(x: number, y: number): void {
    const ry = (Math.atan2(y, x) * 180 / Math.PI) + 45 + 360;
    this.target.value.ry = ry - 360 * Math.floor(ry / 360)
  }
}

function format(n: number): string {
  return numberFormat.value?.format(sensorSignal(n)) ?? ''
}

onMounted(() => {
  moveGrabber.value && graphic.value?.systemZero && new MoveHandler(moveGrabber.value, graphic.value.systemZero, tHandle, objectTransform)
  rotateGrabber.value && rotateZero.value && new RotationHandler(rotateGrabber.value, rotateZero.value, rHandle, objectTransform)
  moveGrabber1.value && graphic.value?.systemZero && new MoveHandler(moveGrabber1.value, graphic.value.systemZero, sHandle, sensorTransform)
  rotateGrabber1.value && rotateZero1.value && new RotationHandler(rotateGrabber1.value, rotateZero1.value, yHandle, sensorTransform)
  numberFormat.value = new Intl.NumberFormat(navigator.languages ?? navigator.language ?? 'en-US')
})
</script>

<template>
  <UAlert title="" color="primary" variant="subtle" class="not-prose border"
          :ui="{ description: 'text-sm leading-6 text-toned' }" tabindex="0">
    <template #description>
      <p class="text-muted mb-3">This demo shows how this sensor works in 2D.</p>
      <div class="flex flex-row gap-2">
        <div class="flex flex-col rounded-md border border-primary">
          <div class="px-2 py-1 border-b border-primary font-bold">Direct distance</div>
          <div class="px-2 py-1 text-right">{{ format(distanceResult.direct) }}</div>
        </div>
        <div class="flex flex-col rounded-md border border-primary">
          <div class="px-2 py-1 border-b border-primary font-bold">Axis X distance</div>
          <div class="px-2 py-1 text-right">{{ format(distanceResult.dX) }}</div>
        </div>
        <div class="flex flex-col rounded-md border border-primary">
          <div class="px-2 py-1 border-b border-primary font-bold">Axis Z distance</div>
          <div class="px-2 py-1 text-right">{{ format(distanceResult.dZ) }}</div>
        </div>
        <div>
          <label><input type="checkbox" v-model="global"/><span
              class="inline-block ps-1">Use global coordinate system</span></label>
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
            <circle cx="0" cy="0" r="1" fill="#008000"/>
            <rect fill="transparent" x="-10" y="-10" width="20" height="20" ref="moveGrabber" data-testid="move-handle"
                  :class="grabbedHandle === tHandle ? 'cursor-grab' : 'cursor-move'"/>
            <rect fill="transparent" x="10" y="-20" width="10" height="10" ref="rotateGrabber"
                  data-testid="rotation-handle"
                  :class="grabbedHandle === rHandle ? 'cursor-grab' : 'cursor-move'"/>
          </g>
          <g xmlns="http://www.w3.org/2000/svg" :transform="sensorTransformText">
            <rect x="0" y="0" width="0" height="0" fill="transparent" ref="rotateZero1" data-testid="sensor-origin"/>
            <g stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round">
              <path d="M0 0h20l-5 5m0-10l5 5" stroke="#C00000"/>
              <path d="M0 0v-20l-5 5m10 0l-5 -5" stroke="#2020FF"/>
            </g>
            <path
                d="M0-12a12 12 0 0 1 0 24a12 12 0 0 1 0-24m0 2a10 10 0 0 0 0 20a10 10 0 0 0 0-20zM1.732 1h4.268v1l3-2l-3-2v1h-4.268a2 2 0 0 0-.732-.732v-4.268h1l-2-3l-2 3h1v4.268a2 2 0 1 0 2.732 2.732z"
                :fill="grabbedHandle === sHandle ? 'pink' : 'purple'"
                :stroke="hoverHandle === sHandle && !grabbedHandle ? 'pink' : 'none'" :stroke-width="1"/>
            <path
                d="M10.607 -18.371A21.213 21.213 0 0 1 18.371 -10.607M10.607 -18.371l4-.75M10.607 -18.371l0 3.5M18.371 -10.607l.75-4M18.371 -10.607l-3.5 0"
                :stroke="grabbedHandle === yHandle ? 'white' : 'aquamarine'"
                :stroke-width="hoverHandle === yHandle && !grabbedHandle ? 2 : 1"/>
            <circle cx="0" cy="0" r="1" fill="#008000"/>
            <rect fill="transparent" x="-10" y="-10" width="20" height="20" ref="moveGrabber1"
                  data-testid="sensor-move-handle"
                  :class="grabbedHandle === sHandle ? 'cursor-grab' : 'cursor-move'"/>
            <rect fill="transparent" x="10" y="-20" width="10" height="10" ref="rotateGrabber1"
                  data-testid="sensor-handle"
                  :class="grabbedHandle === yHandle ? 'cursor-grab' : 'cursor-move'"/>
          </g>
          <DistanceDimension axis="x" :start-x="gridSize.w / 2 + sensorTransform.dx"
                             :start-y="gridSize.h / 2 - sensorTransform.dz"
                             :offset-x="dimensionOffsets.x.x" :offset-y="dimensionOffsets.x.y"
                             :length="distanceResult.dX" :angle="dimensionAngle"
                             :label="format(Math.abs(distanceResult.dX))" :width="gridSize.w" :height="gridSize.h"/>
          <DistanceDimension axis="z" :start-x="projection.x" :start-y="projection.y"
                             :offset-x="dimensionOffsets.z.x" :offset-y="dimensionOffsets.z.y"
                             :length="distanceResult.dZ" :angle="dimensionAngle - 90"
                             :label="format(Math.abs(distanceResult.dZ))" :width="gridSize.w" :height="gridSize.h"/>
        </Graphic2dBase>
      </div>
    </template>
  </UAlert>
</template>
