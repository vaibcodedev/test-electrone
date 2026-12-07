/**
 * «<Що> переміщено в кошик» with «Скасувати». Lives next to useApiMutation (its `trashUndo` option shows the same
 * toast); re-exported here for the modules that call it from their own onSuccess.
 */
export { toastTrashed } from '@/api/query'
