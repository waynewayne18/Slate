import { Component, type ReactNode } from "react";
import { Button, Empty } from "../ui/index.tsx";

/** Keeps a fault in one screen from taking the rest of the page with it. Give it a `key` that changes with the screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() {
    if (!this.state.failed) return this.props.children;
    return <Empty creature="Something went wrong" title="Something went wrong on this page"><p>Your work is saved. If it happens again after loading the page, please report it.</p><Button look="primary" onClick={() => this.setState({ failed: false })}>Load it again</Button></Empty>;
  }
}
