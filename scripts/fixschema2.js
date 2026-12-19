const fs = require("fs");
let s = fs.readFileSync("prisma/schema.prisma", "utf8");

// 1. Topic: remove mockTests relation (MockTest has no topic field)
s = s.replace("  mockTests MockTest[]\n", "");

// 2. Exam.subject optional
s = s.replace("  subject     Subject  @relation(fields: [subjectId], references: [id], onDelete: SetNull)", "  subject     Subject?  @relation(fields: [subjectId], references: [id], onDelete: SetNull)");

// 3. Question.topic optional
s = s.replace("  topic           Topic          @relation(fields: [topicId], references: [id], onDelete: SetNull)", "  topic           Topic?         @relation(fields: [topicId], references: [id], onDelete: SetNull)");

// 4. Question.exam optional
s = s.replace("  exam            Exam           @relation(fields: [examId], references: [id], onDelete: SetNull)", "  exam            Exam?          @relation(fields: [examId], references: [id], onDelete: SetNull)");

// 5. MockTest.exam optional
s = s.replace("  exam        Exam     @relation(fields: [examId], references: [id], onDelete: SetNull)", "  exam        Exam?    @relation(fields: [examId], references: [id], onDelete: SetNull)");

// 6. Question: add responses + importedFile relations (after options line)
s = s.replace("  options         QuestionOption[]\n", "  options         QuestionOption[]\n  responses       StudentResponse[]\n  importedFile    ImportedFile?  @relation(fields: [sourceFileId], references: [id])");

// 7. ImportedFile: add errors relation
s = s.replace("  questions   Question[]\n", "  questions   Question[]\n  errors      ImportError[]\n");

// 8. Question.model bookmarks already exists; keep.

fs.writeFileSync("prisma/schema.prisma", s);
console.log("done");
