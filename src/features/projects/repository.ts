import type { DesignDocument } from '../../types/design'

/**
 * Storage abstraction. Step-2 uses localStorage (local-first);
 * a Supabase implementation can replace this later without UI changes.
 */
export interface DesignRepository {
  list(): Promise<DesignDocument[]>
  get(id: string): Promise<DesignDocument | null>
  save(design: DesignDocument): Promise<void>
  remove(id: string): Promise<void>
  rename(id: string, title: string): Promise<void>
}
