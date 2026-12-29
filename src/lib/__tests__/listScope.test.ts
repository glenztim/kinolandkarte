import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCinemaList } from "../listScope.ts";
import { getVisibleViewport } from "../mapBounds.ts";

const cinema = (id: string, longitude: number, latitude = 50) => ({
  id,
  name: id,
  latitude,
  longitude,
  kino_score: null,
});

const far = cinema("far", 13);
const near = cinema("near", 10.1);
const mid = cinema("mid", 10.5);
const all = [far, mid, near];
const bounds = { west: 9, east: 11, south: 49, north: 51 };
const referencePoint = { latitude: 50, longitude: 10 };
const ids = (rows: { cinema: { id: string } }[]) => rows.map((row) => row.cinema.id);

test("restricted: only cinemas in view, nearest first", () => {
  const list = buildCinemaList({
    cinemas: all, bounds, referencePoint, sortMode: "distance", selected: null,
  });
  assert.deepEqual(ids(list.rows), ["near", "mid"]);
  assert.equal(list.count, 2);
});

test("unrestricted: every cinema, distances still from the reference point", () => {
  const list = buildCinemaList({
    cinemas: all, bounds: null, referencePoint, sortMode: "za", selected: null,
  });
  assert.deepEqual(ids(list.rows), ["near", "mid", "far"]);
  assert.equal(list.count, 3);
  assert.ok(list.rows.every((row) => row.distanceKm !== null));
});

test("the selected cinema is pinned on top, once, and not counted if out of view", () => {
  const inView = buildCinemaList({
    cinemas: all, bounds, referencePoint, sortMode: "distance", selected: mid,
  });
  assert.deepEqual(ids(inView.rows), ["mid", "near"]);
  assert.equal(inView.count, 2);

  const outside = buildCinemaList({
    cinemas: all, bounds, referencePoint, sortMode: "distance", selected: far,
  });
  assert.deepEqual(ids(outside.rows), ["far", "near", "mid"]);
  assert.equal(outside.count, 2);
});

/** A flat 1000×800 canvas: x maps to longitude, y (downwards) to latitude. */
const flat = ([x, y]: [number, number]) => ({ lng: x / 100, lat: 60 - y / 100 });
const size = { width: 1000, height: 800 };

test("visible area leaves out the panel and the sheet", () => {
  assert.deepEqual(getVisibleViewport(size, { left: 400, bottom: 0 }, flat), {
    bounds: { west: 4, east: 10, south: 52, north: 60 },
    center: { latitude: 56, longitude: 7 },
  });
  assert.deepEqual(getVisibleViewport(size, { left: 0, bottom: 400 }, flat), {
    bounds: { west: 0, east: 10, south: 56, north: 60 },
    center: { latitude: 58, longitude: 5 },
  });
});

test("rotated map: bounds are the box around all four corners", () => {
  // 90° turn: screen x runs south, screen y runs east.
  const rotated = ([x, y]: [number, number]) => ({ lng: y / 100, lat: 60 - x / 100 });
  assert.deepEqual(getVisibleViewport(size, { left: 0, bottom: 0 }, rotated)?.bounds, {
    west: 0, east: 8, south: 50, north: 60,
  });
});

test("nothing uncovered: no viewport", () => {
  assert.equal(getVisibleViewport(size, { left: 1000, bottom: 0 }, flat), null);
});
