import type { Paper, Question } from "./papers";

const items: Array<Pick<Question, "text" | "options" | "subject" | "topic" | "subtopic" | "answer" | "explanation" | "elimination">> = [
  { text: "Which constitutional remedy allows a court to ask why a person is being detained?", options: ["Mandamus", "Habeas corpus", "Quo warranto", "Prohibition"], subject: "General Awareness", topic: "Indian Polity", subtopic: "Fundamental Rights", answer: 1, explanation: "Habeas corpus lets a court review the legality of a detention.", elimination: ["Mandamus directs a public authority to perform a duty.", "Quo warranto concerns entitlement to a public office."] },
  { text: "A town’s population increases by 20% and then decreases by 20%. What is the net change?", options: ["No change", "2% decrease", "4% decrease", "4% increase"], subject: "Quantitative Aptitude", topic: "Percentages", subtopic: "Successive change", answer: 2, explanation: "Starting at 100 gives 120 after the increase and 96 after the decrease.", elimination: ["The second 20% is calculated on 120, so the two changes cannot cancel."] },
  { text: "Which of the following is NOT a feature of a Money Bill in India?", options: ["Introduced in the Lok Sabha", "Speaker certifies the bill", "Rajya Sabha may recommend changes", "Rajya Sabha can amend it on its own"], subject: "General Awareness", topic: "Indian Polity", subtopic: "Parliament", answer: 3, explanation: "The Rajya Sabha may make recommendations on a Money Bill but cannot amend it on its own.", elimination: ["The first three options describe established features. Since the question asks NOT, eliminate each true statement."] },
  { text: "Find the next number in the series: 3, 7, 15, 31, …", options: ["47", "62", "63", "65"], subject: "Reasoning", topic: "Number Series", subtopic: "Recurrence patterns", answer: 2, explanation: "Each term is twice the previous term plus one. So 31 × 2 + 1 = 63.", elimination: ["A constant difference does not fit the sequence. The differences double each time."] },
  { text: "Choose the word closest in meaning to ‘abate’.", options: ["Intensify", "Diminish", "Endure", "Begin"], subject: "English", topic: "Vocabulary", subtopic: "Synonyms", answer: 1, explanation: "Abate means to become less intense or widespread.", elimination: ["Intensify is the opposite. Endure means to continue or bear something."] },
  { text: "An item priced at ₹800 is sold at a 15% discount. What is the selling price?", options: ["₹650", "₹670", "₹680", "₹700"], subject: "Quantitative Aptitude", topic: "Percentages", subtopic: "Discounts", answer: 2, explanation: "15% of ₹800 is ₹120, so the selling price is ₹680.", elimination: ["Find 10% and 5% separately to avoid calculating a long decimal."] },
  { text: "Which Article of the Indian Constitution guarantees equality before the law?", options: ["Article 14", "Article 16", "Article 19", "Article 21"], subject: "General Awareness", topic: "Indian Polity", subtopic: "Fundamental Rights", answer: 0, explanation: "Article 14 guarantees equality before the law and equal protection of the laws.", elimination: ["Article 16 is specifically about equality of opportunity in public employment."] },
  { text: "Choose the correct form: Neither of the answers _____ correct.", options: ["are", "were", "is", "have been"], subject: "English", topic: "Grammar", subtopic: "Subject–verb agreement", answer: 2, explanation: "In this sentence 'neither' takes a singular verb, so 'is' fits.", elimination: ["'Answers' is part of a prepositional phrase and does not control the verb."] },
  { text: "Find the next number in the series: 4, 9, 19, 39, …", options: ["69", "78", "79", "81"], subject: "Reasoning", topic: "Number Series", subtopic: "Recurrence patterns", answer: 2, explanation: "Double the previous term and add one to get 79.", elimination: ["Adding a fixed difference does not match earlier terms."] },
  { text: "The distance between two stations is 240 km. What is the average speed for a journey of 3 hours?", options: ["60 km/h", "72 km/h", "80 km/h", "90 km/h"], subject: "Quantitative Aptitude", topic: "Speed and Distance", subtopic: "Average speed", answer: 2, explanation: "Average speed is distance divided by time, or 240 ÷ 3 = 80 km/h.", elimination: ["Multiply each candidate speed by 3 hours to check which gives 240 km."] },
  { text: "Consider these statements about Lok Sabha: (1) It is the lower house. (2) All its members are nominated. Which statements are correct?", options: ["1 only", "2 only", "Both", "Neither"], subject: "General Awareness", topic: "Indian Polity", subtopic: "Parliament", answer: 0, explanation: "Lok Sabha is the lower house and its members are elected, so only statement 1 is correct.", elimination: ["Statement 2 is false, eliminating both options that include it."] },
  { text: "A price rises from ₹500 to ₹625. What is the percentage increase?", options: ["20%", "22%", "25%", "30%"], subject: "Quantitative Aptitude", topic: "Percentages", subtopic: "Percentage increase", answer: 2, explanation: "The increase is ₹125, which is 25% of the original ₹500.", elimination: ["Using the new price as the denominator gives a distractor of 20%."] },
];

function makeDemo(year: number, indices: number[]): Paper {
  const questions: Question[] = indices.map((index, position) => ({
    ...items[index],
    id: `demo-${year}-${position}`,
    number: String(position + 1),
    page: 1 + Math.floor(position / 4),
    theme: items[index].subtopic,
    framing: index === 10 ? "Statement-based" : [1, 5, 9, 11].includes(index) ? "Calculation" : "Direct",
    traps: index === 2 ? ["Negative wording"] : index === 11 ? ["Wrong denominator"] : [],
    difficulty: index === 1 ? "Hard" : [2, 5, 10, 11].includes(index) ? "Moderate" : "Easy",
    effort: index === 1 ? 90 : [5, 9, 11].includes(index) ? 55 : 35,
    answerStatus: "suggested",
    review: index === 4 ? "Check the word against a trusted dictionary when revising vocabulary." : null,
  }));
  return {
    id: `demo-${year}`, exam: "SSC CGL", year, tier: "Tier 1", shift: null, language: "English",
    filename: `Illustrative practice set ${year}.pdf`, pages: Math.ceil(questions.length / 4),
    status: "ready", progress: 100, created_at: `${year}-09-12T00:00:00Z`, questions,
  };
}

export const demoPapers = [makeDemo(2025, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), makeDemo(2024, [0, 3, 5, 6, 7, 9, 11]), makeDemo(2023, [0, 3, 4, 6, 9, 11])];
