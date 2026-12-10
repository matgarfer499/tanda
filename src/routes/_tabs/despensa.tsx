import { createFileRoute } from "@tanstack/react-router";
import { Pantry } from "@/features/pantry/pantry";

export const Route = createFileRoute("/_tabs/despensa")({ component: Pantry });
