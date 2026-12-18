import { describe, expect, it } from "vitest";
import { analyzeContent } from "../index.js";
import { detectFileLanguage } from "@promptguard/shared";

describe("multi-language profiles", () => {
  const cases = [
    ["c#", 'var cmd = new SqlCommand($"SELECT * FROM Users WHERE Id = {id}", conn);', "CS001", 'new SqlCommand("SELECT * FROM Users WHERE Id = @id", conn);'],
    ["php", 'echo $_GET["name"];', "PHP003", 'echo htmlspecialchars($name);'],
    ["py", "subprocess.run(command, shell=True)", "PY002", "subprocess.run(args, shell=False)"],
    ["golang", "tls.Config{InsecureSkipVerify: true}", "GO001", "tls.Config{InsecureSkipVerify: false}"],
    ["angular", "sanitizer.bypassSecurityTrustHtml(userHtml)", "NG001", "this.title = userHtml"],
    ["vue", '<div v-html="userHtml"></div>', "VUE001", '<div>{{ userHtml }}</div>'],
    ["react", "<div dangerouslySetInnerHTML={{ __html: data }} />", "REACT001", "<div>{data}</div>"],
    ["java", "new ObjectInputStream(input)", "JAVA002", "new BufferedReader(input)"]
  ] as const;
  it.each(cases)("%s detects a risky pattern but not the safer example", (language, bad, id, good) => {
    expect(analyzeContent({inputType: "code", language, content: bad}).findings.map(f => f.ruleId)).toContain(id);
    expect(analyzeContent({inputType: "code", language, content: good}).findings.map(f => f.ruleId)).not.toContain(id);
  });
  it("does not apply JS await heuristics to Python", () => {
    expect(analyzeContent({inputType: "code", language: "python", content: "await load_user()"}).findings).toEqual([]);
  });
  it("supports SQL profiles without JS heuristics", () => {
    expect(analyzeContent({inputType: "sql", content: "DELETE FROM users;"}).findings.map(f => f.ruleId)).toContain("SQL001");
    expect(analyzeContent({inputType: "sql", content: "DELETE FROM users WHERE id = 1;"}).findings).toEqual([]);
  });
  it("masks Go credentials in findings", () => {
    const secret = "fake_password_for_test_123";
    const findings = analyzeContent({inputType: "code", language: "go", content: 'password := "' + secret + '"'}).findings;
    expect(findings.map(f => f.ruleId)).toContain("JS006");
    expect(JSON.stringify(findings)).not.toContain(secret);
  });
  it("recognizes uploaded file extensions and Angular filenames", () => {
    for (const [name, language] of [["x.cs", "csharp"], ["x.php", "php"], ["x.py", "python"], ["x.go", "go"], ["x.component.ts","angular"], ["x.vue","vue"], ["x.tsx","react"], ["x.java","java"], ["Dockerfile","dockerfile"], ["x.sql","sql"]]) {
      expect(detectFileLanguage(name!)?.language).toBe(language);
    }
    expect(detectFileLanguage("unknown.txt")).toBeNull();
  });
});
