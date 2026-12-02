/** The reveal is portalled out of animated workspace ancestors.
 * Cleanup is shared with route changes so no modal can outlive its screen. */
export function clearLegendRevealPortal(){
 document.querySelectorAll("body > .ppw-legend-reveal").forEach(node=>node.remove());
 document.documentElement.classList.remove("ppw-legend-modal-open");
}
