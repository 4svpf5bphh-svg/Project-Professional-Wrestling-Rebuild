import type {OriginalGenesisSource} from "../src/domain/original-genesis-projection.js";
import type {FoundingGuest} from "../src/db/founding-preparation.js";

export function deriveFoundingGenesis(raw:OriginalGenesisSource,selected:readonly string[]):{
 source:OriginalGenesisSource;
 founders:{promotion:string;bonus:number;grants:OriginalGenesisSource["contracts"];guests:FoundingGuest[]}[];
};
