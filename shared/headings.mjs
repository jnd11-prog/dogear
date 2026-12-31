// The catalog subjects a reading can choose from. Left to itself, the model makes up headings such as
// "momentary peace", and nothing is filed under those. These are the subjects that name a theme among the
// most common ones on 4,400 books of fiction, poetry, essays and memoir in Open Library, counted in
// December 2026. Genres, places, formats and prizes were taken out.
export const HEADINGS = `
adopted children; adultery; alcoholism; animals; art; artists; bereavement; betrayal; books and reading; brothers;
brothers and sisters; cancer; cats; childhood and youth; children of clergy; christian life; city and town life; civil rights;
civilization; clergy; colonies; coming of age; conduct of life; conflict of generations; conscience; country life; courage;
courtship; creativity; crime; cultural heritage; death; diaries; diseases; divorce; dogs; dreams; drug addicts; dysfunctional families;
education; emigration and immigration; epidemics; escapes; ethics; family life; family relationships; family secrets;
fate and fatalism; fathers; fathers and daughters; fathers and sons; female friendship; feminism; first loves; flowers;
frontier and pioneer life; future life; gay men; gender identity; good and evil; grandparents; grief; health; heroes; homeless persons;
homosexuality; human rights; human-animal relationships; husband and wife; identity; illegitimate children; imagination;
immigrants; impostors and imposture; inheritance and succession; interpersonal relations; islands; journalists; justice; lesbians;
liberty; life change events; love; male friendship; man-woman relationships; manners and customs; marriage; married women;
memory; men; mental health; mental illness; metamorphosis; middle-aged men; middle-aged women; missing persons; motherhood;
mothers; mothers and daughters; mothers and sons; mountain life; music; nature; older men; orphans; parent and adult child;
parent and child; photography; physicians; political activists; poor; poverty; pregnancy; prisoners; race relations; racism;
recluses; refugees; religion; revenge; rich people; schools; science; seafaring life; secrets; self-realization; sexuality;
siblings; single mothers; single women; sisters; slavery; social classes; social isolation; social justice; soldiers; space and time;
spiritual life; sports; suicide; survival; teachers; technology; teenage boys; teenage girls; totalitarianism; travel; trees;
truthfulness and falsehood; twins; villages; violence; war; widowers; widows; winter; wives; young men; young women; youth
`
  .split(";")
  .map((s) => s.trim());
