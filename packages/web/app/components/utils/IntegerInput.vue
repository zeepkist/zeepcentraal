<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
	min?: number
	max?: number
	fastStep?: number
}>(), {
	fastStep: 10,
})
const model = defineModel<number>({ required: true })
const bounds = computed(() => {
	const min = props.min === undefined ? undefined : Math.ceil(props.min)
	const max = props.max === undefined ? undefined : Math.floor(props.max)
	if ((min !== undefined && !Number.isFinite(min)) ||
	    (max !== undefined && !Number.isFinite(max)) ||
	    (min !== undefined && max !== undefined && min > max)) {
		throw new RangeError('IntegerInput requires valid bounds containing at least one integer')
	}
	return { min, max }
})

function setValue(input: HTMLInputElement, value: number) {
	const rounded = Math.round(value)
	const bounded = Math.max(bounds.value.min ?? -Infinity, Math.min(bounds.value.max ?? Infinity, rounded))
	if (!Number.isFinite(bounded)) throw new RangeError('IntegerInput value must be finite')
	if (input.valueAsNumber !== bounded) input.value = String(bounded)
	model.value = bounded
}

function update(event: Event) {
	const input = event.currentTarget as HTMLInputElement
	if (Number.isFinite(input.valueAsNumber)) setValue(input, input.valueAsNumber)
}

function restore(event: Event) {
	const input = event.currentTarget as HTMLInputElement
	if (!Number.isFinite(input.valueAsNumber)) input.value = String(model.value)
}

function step(event: KeyboardEvent, direction: number) {
	const input = event.currentTarget as HTMLInputElement
	if (input.readOnly || input.disabled) return
	if (!Number.isSafeInteger(props.fastStep) || props.fastStep <= 0) {
		throw new RangeError('IntegerInput fastStep must be a positive safe integer')
	}
	event.preventDefault()
	setValue(input, model.value + direction * props.fastStep)
}
</script>

<template>
	<input type="number" step="1" inputmode="numeric" :min="bounds.min" :max="bounds.max" :value="model"
	       :title="`Page Up or Page Down changes the value by ${fastStep}.`"
	       @input="update" @blur="restore"
	       @keydown.page-up="step($event, 1)" @keydown.page-down="step($event, -1)"/>
</template>
