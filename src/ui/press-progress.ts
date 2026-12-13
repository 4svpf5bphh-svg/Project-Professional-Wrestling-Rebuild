import type {CompletedShowView} from "../db/show-results-view.js";

/** The three authored questions always exist. Only saved answers and the
 * dismissal receipt indicate that this manager has taken part. */
export function labelPressAction(action:HTMLButtonElement,progress:CompletedShowView["pressProgress"]){
 const {answered=0,dismissed=false}=progress??{};
 const skipped=dismissed&&!answered;
 action.disabled=skipped;
 action.textContent=skipped?"Press conference skipped":
  dismissed||answered>=3?"Revisit press conference":
  answered?"Resume press conference":"Start press conference";
}
