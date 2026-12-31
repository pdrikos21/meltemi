import { Component, type ReactNode } from "react";

type Props = {
  /** called once, so something simpler can take its place */
  onFailure: () => void;
  children: ReactNode;
};

/** Something that a passenger can do without, such as a 3D picture. When it breaks, the page goes on without it. */
export class Fragile extends Component<Props, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  override componentDidCatch() {
    this.props.onFailure();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
