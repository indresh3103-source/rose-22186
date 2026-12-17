export type InteractionState = {
  yaw: number;
  pitch: number;
  zoom: number;
  targetZoom: number;
  dragging: boolean;
  lastInteract: number;
  scatterPulse: number;
  bloomPulse: number;
  pointerId: number | null;
  lastX: number;
  lastY: number;
  downX: number;
  downY: number;
  moved: number;
  downTime: number;
};

export function createInteraction(): InteractionState {
  return {
    yaw: 0,
    pitch: 0,
    zoom: 1,
    targetZoom: 1,
    dragging: false,
    lastInteract: 0,
    scatterPulse: 0,
    bloomPulse: 0,
    pointerId: null,
    lastX: 0,
    lastY: 0,
    downX: 0,
    downY: 0,
    moved: 0,
    downTime: 0,
  };
}
