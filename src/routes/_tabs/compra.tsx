import { createFileRoute } from "@tanstack/react-router";
import { Shopping } from "@/features/shopping/shopping";

export const Route = createFileRoute("/_tabs/compra")({ component: Shopping });
