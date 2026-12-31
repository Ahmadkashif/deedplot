"use client";
import type { Scene, SceneSide } from "@/product/scene";
import { Plat } from "./plat";
const says = (s: SceneSide) => `Call ${s.n}`;
export const SharedPlat = ({ scene, label }: { scene: Scene; label: string }) => <Plat scene={scene} label={label} says={says} />;
