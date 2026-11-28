/** Shared labels for bounded programme projections. Expressions are internal SQL. */
export function programmeLabelSql(format:string,sideA:string,sideB:string):string{
 return `CASE
  WHEN ${format}='RIVALRY' THEN COALESCE(${sideA},'Story cast')
    || COALESCE(' vs ' || ${sideB},'')
  ELSE concat_ws(' · ',COALESCE(${sideA},'Story cast'),CASE ${format}
    WHEN 'SOLO' THEN 'Solo journey' WHEN 'RELATIONSHIP' THEN 'Relationship'
    WHEN 'FACTION' THEN 'Faction story' ELSE 'Story' END)
  END`;
}
