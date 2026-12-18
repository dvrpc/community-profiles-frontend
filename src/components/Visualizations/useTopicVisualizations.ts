"use client";

import { useEffect, useState } from "react";
import { useInView } from "react-intersection-observer";
import { API_BASE_URL } from "@/consts";
import { GeoLevel, Viz } from "@/types/types";
import { useCartVizVars } from "../DataCart/CartProvider";

function collectChartVariables(visualizations: Viz[]): string[] {
  const variables: string[] = [];
  visualizations.forEach((viz) => {
    if (viz.file.type == "chart") {
      variables.push(...viz.variables);
    }
  });
  return variables;
}

export function useTopicVisualizations(
  topicId: number,
  geoLevel: GeoLevel,
  geoid: string,
  enabled = true,
) {
  const [visualizations, setVisualizations] = useState<Viz[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const { setVizVars } = useCartVizVars();
  const { ref, inView } = useInView({ threshold: 0 });

  useEffect(() => {
    if (isLoaded || !inView || !enabled) return;
    let cancelled = false;

    const fetchVisualizations = async () => {
      let url = `${API_BASE_URL}/viz/${topicId}/${geoLevel}`;
      if (geoLevel != "region") {
        url += `/${geoid}`;
      }
      const vizResponse = await fetch(url);
      const data = (await vizResponse.json()) as Viz[];
      if (cancelled) return;
      setVizVars(topicId, collectChartVariables(data));
      setVisualizations(data);
      setIsLoaded(true);
    };

    fetchVisualizations();
    return () => {
      cancelled = true;
    };
  }, [inView, isLoaded, enabled, topicId, geoLevel, geoid, setVizVars]);

  return { ref, visualizations };
}
