import 'fabric'

declare module 'fabric' {
  interface FabricObject {
    /** @erase2d/fabric が、消しゴムの対象かどうかの判定に使う */
    erasable?: boolean
  }
}
