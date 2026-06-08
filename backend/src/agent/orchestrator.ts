import { Run } from '../models/Run';
import { LLMClient } from './llm';
import { fetchIssue, parseGithubUrl, fetchRepoTree, fetchFileContent } from '../tools/github';

const llm = new LLMClient();

export async function startAgentRun(runId: string, issueUrl: string) {
  let run = await Run.findById(runId);
  if (!run) return;

  const log = async (msg: string) => {
    run = await Run.findById(runId);
    if (run) {
      run.logs.push(`[${new Date().toISOString()}] ${msg}`);
      await run.save();
    }
  };

  const updateStatus = async (status: string) => {
    run = await Run.findById(runId);
    if (run) {
      run.status = status;
      await run.save();
    }
  };

  try {
    // Phase 1: Issue Analysis & Architect Agent
    await updateStatus('Issue Analysis');
    await log(`Starting serverless analysis for issue: ${issueUrl}`);
    const { owner, repo, number } = parseGithubUrl(issueUrl);
    if (number === undefined) throw new Error('Expected an issue URL, but got a repository URL.');
    
    const issue = await fetchIssue(owner, repo, number);
    await log(`Fetched issue #${issue.number}: ${issue.title}`);

    // Phase 2: Repository Setup (Serverless Discovery)
    await updateStatus('Repository Setup');
    await log(`Fetching repository tree via GitHub API for ${owner}/${repo}...`);
    const treeFiles = await fetchRepoTree(owner, repo);
    await log(`Found ${treeFiles.length} files in repository tree.`);

    // Architect Agent: Pick the file to edit
    await log('Architect Agent is analyzing the repository to find the target file...');
    const architectPrompt = `You are an expert Architect Agent. Given this GitHub Issue and a list of repository files, reply with ONLY the exact filepath of the single file most likely to need a fix. Do not include quotes or markdown formatting.\n\nIssue Title: ${issue.title}\nIssue Body: ${issue.body}\n\nFiles:\n${treeFiles.join('\n')}`;
    
    const targetFileResponse = await llm.chat([{ role: 'user', content: architectPrompt }]);
    const targetFile = targetFileResponse.trim();
    
    if (!treeFiles.includes(targetFile)) {
      throw new Error(`Architect Agent selected invalid file: ${targetFile}`);
    }
    await log(`Architect Agent selected target file: ${targetFile}`);

    // Phase 3: Implementation (Coder Agent)
    await updateStatus('Implementation');
    await log(`Fetching source code for ${targetFile}...`);
    const { content: originalCode } = await fetchFileContent(owner, repo, targetFile);

    await log('Coder Agent is generating the fix...');
    const coderPrompt = `You are an expert Coder Agent. Your task is to fix the following GitHub Issue in the provided source code.\n\nIssue Title: ${issue.title}\nIssue Body: ${issue.body}\n\nTarget File: ${targetFile}\nOriginal Code:\n\`\`\`\n${originalCode}\n\`\`\`\n\nProvide the complete, updated file content wrapped in <file_content>...</file_content> tags. Do not truncate the file. Provide the ENTIRE updated file. Then provide a short PR title and PR body summary wrapped in <pr_title>...</pr_title> and <pr_body>...</pr_body> tags.`;
    
    let coderResponse = await llm.chat([{ role: 'user', content: coderPrompt }]);
    let newFileContent = extractTag(coderResponse, 'file_content');
    
    if (!newFileContent) throw new Error('Coder Agent failed to provide <file_content>.');

    // Phase 4: Validation (Reviewer Agent)
    await updateStatus('Validation');
    await log('Reviewer Agent is analyzing the proposed code for syntax and logic errors...');
    
    let isApproved = false;
    let attempts = 0;
    const maxAttempts = 3;

    while (!isApproved && attempts < maxAttempts) {
      attempts++;
      const reviewerPrompt = `You are a strict Senior Reviewer Agent. Review this updated code for an issue fix. Does it have any syntax errors, missing imports, or obvious logic flaws? If it is perfect, reply EXACTLY with "PASS". If it has errors, reply with "FAIL: <reason>".\n\nTarget File: ${targetFile}\nProposed Code:\n\`\`\`\n${newFileContent}\n\`\`\``;
      
      const reviewerResponse = await llm.chat([{ role: 'user', content: reviewerPrompt }]);
      
      if (reviewerResponse.trim().toUpperCase() === 'PASS') {
        isApproved = true;
        await log('Reviewer Agent approved the code. PASS.');
      } else {
        await log(`Reviewer Agent rejected the code (Attempt ${attempts}/${maxAttempts}): ${reviewerResponse}`);
        if (attempts >= maxAttempts) {
          await log('Max self-correction attempts reached. Proceeding with best effort.');
          break;
        }
        await log('Sending feedback back to Coder Agent for self-correction...');
        const fixPrompt = `Your previous code was rejected by the Reviewer Agent with this feedback: ${reviewerResponse}\n\nPlease fix the errors and provide the updated complete file content wrapped in <file_content>...</file_content> tags.`;
        coderResponse = await llm.chat([
          { role: 'user', content: coderPrompt },
          { role: 'assistant', content: coderResponse },
          { role: 'user', content: fixPrompt }
        ]);
        newFileContent = extractTag(coderResponse, 'file_content') || newFileContent;
      }
    }

    // Phase 5: PR Generation
    await updateStatus('PR Generation');
    
    run = await Run.findById(runId);
    if (run) {
      run.targetFilePath = targetFile;
      run.newFileContent = newFileContent;
      run.diff = `@@ -1,Original +1,Updated @@\n- File: ${targetFile}\n- See GitHub Pull Request for exact line-by-line diff.`;
      run.prTitle = extractTag(coderResponse, 'pr_title') || `fix: resolve issue #${number}`;
      run.prBody = extractTag(coderResponse, 'pr_body') || 'Implemented fix as requested in issue.';
      run.status = 'Complete';
      await run.save();
    }
    await log('Run completed successfully. PR details generated and ready to push to GitHub.');

  } catch (error: any) {
    await updateStatus('Failed');
    await log(`Error: ${error.message}`);
  }
}

function extractTag(text: string, tag: string): string | null {
  const regex = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`);
  const match = text.match(regex);
  return match ? match[1].trim() : null;
}
