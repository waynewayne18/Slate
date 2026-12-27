import type { ReactNode } from "react";
import { Corner } from "../../app/clock/corner.tsx";
import { Link } from "../../app/router.tsx";
import { Logo } from "../../ui/index.tsx";
import "./top-bar.css";

/** Slate's name, which leads home, and whatever belongs beside it. */
export const TopBar = ({ children }: { children?: ReactNode }) => <header className="top-bar"><Link className="top-bar-name" to={{ screen: "home" }}><Logo />Slate</Link>{children}<Corner /></header>;
