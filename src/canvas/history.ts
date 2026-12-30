import type { Canvas } from 'fabric'
import { loadCanvasJSON, serializeCanvas } from './engine'

const MAX_HISTORY = 50

/**
 * Undo/redo stack of serialized canvas states.
 * Call `record()` after changes (debounced internally);
 * `isRestoring` prevents feedback loops while undo/redo applies.
 */
interface HistorySnapshot {
  width: number
  height: number
  background: string
  json: Record<string, unknown>
}

export class CanvasHistory {
  private undoStack: string[] = []
  private redoStack: string[] = []
  private timer: ReturnType<typeof setTimeout> | null = null
  isRestoring = false
  onChange: (() => void) | null = null
  /** Called after undo/redo when the snapshot size differs (Magic Resize). */
  onRestoreSize: ((width: number, height: number, background: string) => void) | null =
    null

  private canvas: Canvas
  constructor(canvas: Canvas) {
    this.canvas = canvas
  }

  get canUndo(): boolean {
    return this.undoStack.length > 1
  }
  get canRedo(): boolean {
    return this.redoStack.length > 0
  }

  /** Seed with the initial state (clears stacks). */
  private snapshot(): string {
    const snap: HistorySnapshot = {
      width: this.canvas.width ?? 1080,
      height: this.canvas.height ?? 1080,
      background:
        typeof this.canvas.backgroundColor === 'string'
          ? this.canvas.backgroundColor
          : '#ffffff',
      json: serializeCanvas(this.canvas),
    }
    return JSON.stringify(snap)
  }

  reset(): void {
    this.undoStack = [this.snapshot()]
    this.redoStack = []
    this.emit()
  }

  record(immediate = false): void {
    if (this.isRestoring) return
    if (this.timer) clearTimeout(this.timer)
    const push = () => {
      const snapshot = this.snapshot()
      if (this.undoStack[this.undoStack.length - 1] === snapshot) return
      this.undoStack.push(snapshot)
      if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift()
      this.redoStack = []
      this.emit()
    }
    if (immediate) push()
    else this.timer = setTimeout(push, 350)
  }

  async undo(background: string): Promise<void> {
    if (!this.canUndo) return
    const current = this.undoStack.pop() as string
    this.redoStack.push(current)
    await this.restore(this.undoStack[this.undoStack.length - 1], background)
  }

  async redo(background: string): Promise<void> {
    if (!this.canRedo) return
    const next = this.redoStack.pop() as string
    this.undoStack.push(next)
    await this.restore(next, background)
  }

  private async restore(snapshot: string, background: string): Promise<void> {
    this.isRestoring = true
    try {
      this.canvas.discardActiveObject()
      const parsed = JSON.parse(snapshot) as Partial<HistorySnapshot> &
        Record<string, unknown>
      if (parsed.json && typeof parsed.width === 'number') {
        const snap = parsed as HistorySnapshot
        if (
          snap.width !== this.canvas.width ||
          snap.height !== this.canvas.height
        ) {
          this.canvas.setDimensions({ width: snap.width, height: snap.height })
          this.onRestoreSize?.(snap.width, snap.height, snap.background)
        }
        await loadCanvasJSON(this.canvas, snap.json, snap.background)
      } else {
        await loadCanvasJSON(this.canvas, parsed, background)
      }
    } finally {
      this.isRestoring = false
      this.emit()
    }
  }

  private emit(): void {
    this.onChange?.()
  }

  /** Per-page stacks: save/restore when switching pages. */
  exportStacks(): { undo: string[]; redo: string[] } {
    if (this.timer) { clearTimeout(this.timer); this.timer = null
      const snap = this.snapshot()
      if (this.undoStack[this.undoStack.length-1] !== snap) this.undoStack.push(snap)
    }
    return { undo: [...this.undoStack], redo: [...this.redoStack] }
  }
  importStacks(stacks: { undo: string[]; redo: string[] } | null): void {
    if (stacks && stacks.undo.length) {
      this.undoStack = [...stacks.undo]; this.redoStack = [...stacks.redo]; this.emit()
    } else this.reset()
  }
  dispose(): void {
    if (this.timer) clearTimeout(this.timer)
  }
}
