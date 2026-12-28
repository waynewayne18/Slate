import type { ReactNode } from "react";
import { Corner } from "../../app/clock/corner.tsx";
import { Link } from "../../app/router.tsx";
import { Logo } from "../../ui/index.tsx";
import { Contact } from "../contact.tsx";
import "./top-bar.css";

/** The name, which leads home, and whatever belongs beside it. */
export const TopBar = ({ children }: { children?: ReactNode }) => <header className="top-bar"><Link className="top-bar-name" to={{ screen: "home" }}><Logo /><span className="beta">beta</span></Link>{children}<Contact /><Corner /></header>;
