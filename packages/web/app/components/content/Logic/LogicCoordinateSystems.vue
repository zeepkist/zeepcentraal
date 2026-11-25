<script setup lang="ts">
import {ref} from 'vue'
import Graphic2dBase from "~/components/utils/Graphic2dBase.vue";
import {graphic2dConstants, local2dConstants} from "~/utils/graphic2d.ts";
import {PointerCaptureHandler} from "~/utils/pointerCaptureHandler.ts";

type GrabHandleType = 't' | 'r'

const gridSize = {w: 500, h: 300},
    objectTransform = ref({dx: 10, dz: 10, ry: 0}),
    objectTransformText = computed(() => `translate(${gridSize.w / 2 + objectTransform.value.dx} ${gridSize.h / 2 - objectTransform.value.dz}) rotate(${objectTransform.value.ry})`),
    tHandle: GrabHandleType = 't',
    rHandle: GrabHandleType = 'r',
    grabbedHandle = ref<GrabHandleType | undefined>(undefined),
    graphic = ref<InstanceType<typeof Graphic2dBase> | undefined>(undefined),
    rotateZero = ref<Element | undefined>(undefined),
    moveGrabber = ref<Element | undefined>(undefined),
    rotateGrabber = ref<Element | undefined>(undefined)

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
  }

  protected applyPosition(x: number, y: number): void {
    const ry = (Math.atan2(y, x) * 180 / Math.PI) + 45 + 360;
    objectTransform.value.ry = ry - 360 * Math.floor(ry / 360)  }
}

onMounted(() => {
  moveGrabber.value && graphic.value?.systemZero && new MoveHandler(moveGrabber.value, graphic.value.systemZero)
  rotateGrabber.value && rotateZero.value && new RotationHandler(rotateGrabber.value, rotateZero.value)
})
</script>

<template>
  <UAlert title="" color="primary" variant="subtle" class="not-prose border"
          :ui="{ description: 'text-sm leading-6 text-toned' }" tabindex="0">
    <template #description>
      <p class="text-muted">
        Global coordinates: <span :class="graphic2dConstants.xClass">x</span> and <span :class="graphic2dConstants.zClass">z</span> axes are
        global.<br>
        Local coordinates: <span :class="local2dConstants.xClass">x</span> and <span :class="local2dConstants.zClass">z</span> axes are
        local. You can change the vehicle orientation to adjust them.
      </p>
      <Graphic2dBase ref="graphic" :width="gridSize.w" :height="gridSize.h">
        <g xmlns="http://www.w3.org/2000/svg" :transform="objectTransformText">
          <rect x="0" y="0" width="0" height="0" fill="transparent" ref="rotateZero"/>
          <g stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <path d="M0 0h20l-5 5m0-10l5 5" :stroke="local2dConstants.xColor"/>
            <path d="M0 0v-20l-5 5m10 0l-5 -5" :stroke="local2dConstants.zColor"/>
          </g>
          <path
              d="M-4 6v-12a2 2 0 0 1 2-2h4a2 2 0 0 12 2v12a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2zM-1-.707v4a1 1 0 0 0 2 0v-4l.5.5a1 1 0 0 0 1.414-1.414l-2.914-2.914l-2.914 2.914a1 1 0 0 0 1.414 1.414zM-8 9v-4a1 1 0 0 1 1-1h1a1 1 0 0 1  1 1v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1zM-8-5v-4a1 1 0 0 1 1-1h1a1 1 0 0 1  1 1v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1zM5 9v-4a1 1 0 0 1 1-1h1a1 1 0 0 1  1 1v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1zM5-5v-4a1 1 0 0 1 1-1h1a1 1 0 0 1  1 1v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1z"
              :fill="grabbedHandle === tHandle ? 'pink' : 'purple'"/>
          <path
              d="M-1-.707v4a1 1 0 0 0 2 0v-4l.5.5a1 1 0 0 0 1.414-1.414l-2.914-2.914l-2.914 2.914a1 1 0 0 0 1.414 1.414z"
              fill="orange"/>
          <path
              d="M10.607 -18.371A21.213 21.213 0 0 1 18.371 -10.607M10.607 -18.371l4-.75M10.607 -18.371l0 3.5M18.371 -10.607l.75-4M18.371 -10.607l-3.5 0"
              :stroke="grabbedHandle === rHandle ? 'white' : 'aquamarine'" stroke-width="1"/>
          <circle cx="0" cy="0" r="1" fill="turquoise"/>
          <rect fill="transparent" x="-10" y="-10" width="20" height="20" ref="moveGrabber"
                :class="grabbedHandle === tHandle ? 'cursor-grab' : 'cursor-move'"/>
          <rect fill="transparent" x="10" y="-20" width="10" height="10" ref="rotateGrabber"
                :class="grabbedHandle === rHandle ? 'cursor-grab' : 'cursor-move'"/>
        </g>
      </Graphic2dBase>
    </template>
  </UAlert>
</template>
