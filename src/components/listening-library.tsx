"use client";

import { ListeningOverview } from "./listening-overview";
import { useListeningUser } from "./use-listening-data";

export function ListeningLibrary() {
  return <ListeningOverview userId={useListeningUser()} />;
}
