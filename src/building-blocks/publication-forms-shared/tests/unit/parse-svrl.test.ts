import { describe, expect, it } from "vitest";

import { parseSvrl } from "../../application/providers/eforms/svrl/parse-svrl";

const svrlReport = `<?xml version="1.0" encoding="UTF-8"?>
<svrl:schematron-output xmlns:svrl="http://purl.oclc.org/dsdl/svrl">
  <svrl:active-pattern name="p" />
  <svrl:fired-rule context="/*" />
  <svrl:failed-assert id="BR-BT-00021-0100" role="ERROR" flag="fatal" test="count(x) > 0" location="/*:ContractNotice[1]/*:ProcurementProject[1]/*:Name[1]">
    <svrl:text>The Title (BT-21) is missing.</svrl:text>
  </svrl:failed-assert>
  <svrl:successful-report id="OK-01" location="/*:ContractNotice[1]">
    <svrl:text>This should be ignored.</svrl:text>
  </svrl:successful-report>
  <svrl:failed-assert id="BR-BT-00500-0100" role="WARNING" test="count(y) > 0" location="/*:ContractNotice[1]">
    <svrl:text>An organisation warning.</svrl:text>
  </svrl:failed-assert>
</svrl:schematron-output>`;

describe("parseSvrl", () => {
    describe("success", () => {
        it("collects only failed-assert elements with their attributes and text", () => {
            // Arrange
            const expectedRuleId = "BR-BT-00021-0100";
            const expectedMessage = "The Title (BT-21) is missing.";

            // Act
            const result = parseSvrl(svrlReport);

            // Assert
            expect(result.isReport).toBe(true);
            expect(result.assertions).toHaveLength(2);
            expect(result.assertions[0]).toEqual({
                location:
                    "/*:ContractNotice[1]/*:ProcurementProject[1]/*:Name[1]",
                test: "count(x) > 0",
                role: "ERROR",
                flag: "fatal",
                ruleId: expectedRuleId,
                message: expectedMessage,
            });
        });

        it("preserves each failed assertion's severity role", () => {
            // Arrange
            const report = svrlReport;

            // Act
            const result = parseSvrl(report);

            // Assert
            expect(
                result.assertions.map((assertion) => assertion.role),
            ).toEqual(["ERROR", "WARNING"]);
        });

        it("reports isReport false for a body that is not an SVRL document", () => {
            // Arrange
            const notSvrl = "<html><body>Gateway timeout</body></html>";

            // Act
            const result = parseSvrl(notSvrl);

            // Assert
            expect(result.isReport).toBe(false);
            expect(result.assertions).toEqual([]);
        });

        it("reports isReport false for an unparseable body", () => {
            // Arrange
            const garbage = "not xml at all";

            // Act
            const result = parseSvrl(garbage);

            // Assert
            expect(result.isReport).toBe(false);
            expect(result.assertions).toEqual([]);
        });

        it("reports isReport false when the parser rejects the markup", () => {
            // Arrange
            const malformedMarkup = "<<<";

            // Act
            const result = parseSvrl(malformedMarkup);

            // Assert
            expect(result.isReport).toBe(false);
            expect(result.assertions).toEqual([]);
        });

        it("finds the report inside a wrapper that holds repeated sibling elements", () => {
            // Arrange
            const ruleId = "BR-BT-00021-0100";
            const wrappedReport = `<envelope><header/><header/><body>${svrlWithAssertion(`<svrl:failed-assert id="${ruleId}" role="ERROR"><svrl:text>Wrapped.</svrl:text></svrl:failed-assert>`)}</body></envelope>`;

            // Act
            const result = parseSvrl(wrappedReport);

            // Assert
            expect(result.isReport).toBe(true);
            expect(
                result.assertions.map((assertion) => assertion.ruleId),
            ).toEqual([ruleId]);
        });

        it("collects failed assertions from repeated fired-rule elements in order", () => {
            // Arrange
            const firstMessage = "First rule failed.";
            const secondMessage = "Second rule failed.";
            const report = svrlWithAssertion(
                `<svrl:fired-rule context="/*"><svrl:failed-assert id="R1" role="ERROR"><svrl:text>${firstMessage}</svrl:text></svrl:failed-assert></svrl:fired-rule><svrl:fired-rule context="/*"><svrl:failed-assert id="R2" role="ERROR"><svrl:text>${secondMessage}</svrl:text></svrl:failed-assert></svrl:fired-rule>`,
            );

            // Act
            const result = parseSvrl(report);

            // Assert
            expect(
                result.assertions.map((assertion) => assertion.message),
            ).toEqual([firstMessage, secondMessage]);
        });

        it("skips a failed-assert element that carries no content", () => {
            // Arrange
            const report = svrlWithAssertion("<svrl:failed-assert/>");

            // Act
            const result = parseSvrl(report);

            // Assert
            expect(result.isReport).toBe(true);
            expect(result.assertions).toEqual([]);
        });

        it("reads a numeric message as its digits", () => {
            // Arrange
            const messageDigits = "2024";
            const report = svrlWithAssertion(
                `<svrl:failed-assert id="R1" role="ERROR"><svrl:text>${messageDigits}</svrl:text></svrl:failed-assert>`,
            );

            // Act
            const result = parseSvrl(report);

            // Assert
            expect(result.assertions[0].message).toBe(messageDigits);
        });

        it("joins a message split across repeated text elements", () => {
            // Arrange
            const firstPart = "First part.";
            const secondPart = "Second part.";
            const report = svrlWithAssertion(
                `<svrl:failed-assert id="R1" role="ERROR"><svrl:text>${firstPart}</svrl:text><svrl:text>${secondPart}</svrl:text></svrl:failed-assert>`,
            );

            // Act
            const result = parseSvrl(report);

            // Assert
            expect(result.assertions[0].message).toBe(
                `${firstPart} ${secondPart}`,
            );
        });

        it("reads the text of a message whose text element carries attributes", () => {
            // Arrange
            const messageText = "Attributed message.";
            const report = svrlWithAssertion(
                `<svrl:failed-assert id="R1" role="ERROR"><svrl:text lang="en">${messageText}</svrl:text></svrl:failed-assert>`,
            );

            // Act
            const result = parseSvrl(report);

            // Assert
            expect(result.assertions[0].message).toBe(messageText);
        });

        it("returns an empty message when the text element carries only attributes", () => {
            // Arrange
            const report = svrlWithAssertion(
                `<svrl:failed-assert id="R1" role="ERROR"><svrl:text lang="en"/></svrl:failed-assert>`,
            );

            // Act
            const result = parseSvrl(report);

            // Assert
            expect(result.assertions[0].message).toBe("");
        });

        it("returns an empty message when the assertion has no text element", () => {
            // Arrange
            const report = svrlWithAssertion(
                `<svrl:failed-assert id="R1" role="ERROR"/>`,
            );

            // Act
            const result = parseSvrl(report);

            // Assert
            expect(result.assertions[0].message).toBe("");
        });
    });
});

function svrlWithAssertion(content: string): string {
    return `<svrl:schematron-output xmlns:svrl="http://purl.oclc.org/dsdl/svrl">${content}</svrl:schematron-output>`;
}
