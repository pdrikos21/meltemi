import { BufferGeometry, CanvasTexture, Float32BufferAttribute, SRGBColorSpace } from "three";
import type { SeatStatus } from "../../../api";

/** One picture holds every label of the cabin, so all of them are drawn in one go. */
const COLUMNS = 20;
const CELL = 100;

export type Label = { text: string; status?: SeatStatus };

const INK: Record<SeatStatus, string> = { FREE: "#ffffff", MINE: "#ffffff", HELD: "#3b2200", BOOKED: "#5b6577" };

/** The sign above the number of a seat. Every state has one, so nobody depends on colour alone. */
function sign(pen: CanvasRenderingContext2D, status: SeatStatus, x: number, y: number) {
  pen.beginPath();
  if (status === "MINE") {
    pen.moveTo(x - 15, y);
    pen.lineTo(x - 4, y + 11);
    pen.lineTo(x + 16, y - 11);
  } else if (status === "BOOKED") {
    pen.moveTo(x - 11, y - 11);
    pen.lineTo(x + 11, y + 11);
    pen.moveTo(x + 11, y - 11);
    pen.lineTo(x - 11, y + 11);
  } else if (status === "HELD") {
    // A clock, because this seat may be free again soon
    pen.arc(x, y, 14, 0, Math.PI * 2);
    pen.moveTo(x, y - 8);
    pen.lineTo(x, y + 1);
    pen.lineTo(x + 7, y + 4);
  }
  pen.stroke();
}

export class Labels {
  readonly texture: CanvasTexture;
  private readonly canvas = document.createElement("canvas");
  private readonly rows: number;

  constructor(count: number) {
    this.rows = Math.ceil(count / COLUMNS);
    this.canvas.width = COLUMNS * CELL;
    this.canvas.height = this.rows * CELL;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
  }

  /** Draws every label again. It takes a few milliseconds and happens only when a seat changes. */
  draw(labels: Label[]) {
    const pen = this.canvas.getContext("2d");
    if (!pen) return;
    pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.lineCap = "round";
    pen.lineJoin = "round";
    pen.lineWidth = 6;
    labels.forEach(({ text, status }, index) => {
      const x = ((index % COLUMNS) + 0.5) * CELL;
      const y = (Math.floor(index / COLUMNS) + 0.5) * CELL;
      if (!status) {
        // The number of a row, on a plate in the aisle
        pen.fillStyle = "#ffffff";
        pen.beginPath();
        pen.roundRect(x - 40, y - 28, 80, 56, 14);
        pen.fill();
      }
      pen.fillStyle = pen.strokeStyle = status ? INK[status] : "#07163d";
      pen.font = `700 ${status ? 34 : 42}px "Figtree Variable", sans-serif`;
      const signed = status !== undefined && status !== "FREE";
      if (signed) sign(pen, status, x, y - 20);
      pen.fillText(text, x, signed ? y + 20 : y + 2);
    });
    this.texture.needsUpdate = true;
  }

  /** Flat squares that show the labels from one index on, each at its own place. */
  squares(first: number, places: { x: number; y: number; z: number }[], size: number, tilt: number): BufferGeometry {
    const position: number[] = [];
    const uv: number[] = [];
    const [up, back] = [Math.cos(tilt) * (size / 2), Math.sin(tilt) * (size / 2)];
    places.forEach(({ x, y, z }, offset) => {
      const index = first + offset;
      const u = (index % COLUMNS) / COLUMNS;
      const v = 1 - Math.floor(index / COLUMNS) / this.rows;
      const [w, h] = [1 / COLUMNS, 1 / this.rows];
      const [left, right] = [x - size / 2, x + size / 2];
      const bottom = [y - up, z - back] as const;
      const top = [y + up, z + back] as const;
      position.push(left, ...bottom, right, ...bottom, right, ...top, left, ...bottom, right, ...top, left, ...top);
      uv.push(u, v - h, u + w, v - h, u + w, v, u, v - h, u + w, v, u, v);
    });
    const squares = new BufferGeometry();
    squares.setAttribute("position", new Float32BufferAttribute(position, 3));
    squares.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    return squares;
  }

  dispose() {
    this.texture.dispose();
  }
}
