import express, { Request, Response } from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { Run } from './models/Run';
import { startAgentRun } from './agent/orchestrator';
import { parseGithubUrl, fetchRepoIssues, forkRepository, createPullRequest, createBranch, commitFile, fetchFileContent } from './tools/github';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/agentic-db';

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch((err) => console.error('❌ MongoDB connection error:', err));

// Routes

app.get('/api/issues', async (req: Request, res: Response) => {
  try {
    const { url, state, labels } = req.query;
    if (!url || typeof url !== 'string') return res.status(400).json({ error: 'url is required' });
    
    const parsed = parseGithubUrl(url);
    const issues = await fetchRepoIssues(
      parsed.owner, 
      parsed.repo, 
      (state as string) || 'open', 
      labels as string | undefined
    );
    res.json(issues);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/runs', async (req: Request, res: Response) => {
  try {
    const { issueUrl } = req.body;
    if (!issueUrl) {
      return res.status(400).json({ error: 'issueUrl is required' });
    }

    const newRun = new Run({ issueUrl });
    await newRun.save();

    // Trigger Agent pipeline asynchronously
    startAgentRun(newRun._id.toString(), issueUrl);

    res.status(201).json(newRun);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/runs', async (req: Request, res: Response) => {
  try {
    const runs = await Run.find().sort({ createdAt: -1 });
    res.json(runs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/runs/:id', async (req: Request, res: Response) => {
  try {
    const run = await Run.findById(req.params.id);
    if (!run) return res.status(404).json({ error: 'Run not found' });
    res.json(run);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/runs/:id/pr', async (req: Request, res: Response) => {
  try {
    const run = await Run.findById(req.params.id);
    if (!run) return res.status(404).json({ error: 'Run not found' });
    
    const title = req.body.title || run.prTitle;
    const body = req.body.body || run.prBody;
    
    if (!title || !body) {
      return res.status(400).json({ error: 'PR data is missing.' });
    }
    
    const { owner, repo, number } = parseGithubUrl(run.issueUrl);
    
    // 1. Fork repository
    const forkData = await forkRepository(owner, repo);
    const authUser = forkData.owner.login;
    
    // Give GitHub API a moment to process the fork
    await new Promise(res => setTimeout(res, 2000));
    
    // 2. Create Branch
    const branchName = `fix/issue-${number}`;
    await createBranch(authUser, repo, branchName, 'master');
    
    // 3. Commit File if we have content
    if (run.targetFilePath && run.newFileContent) {
      let fileSha: string | undefined;
      try {
        const fileData = await fetchFileContent(authUser, repo, run.targetFilePath, branchName);
        fileSha = fileData.sha;
      } catch (e) {
        // File doesn't exist yet, that's fine
      }
      
      await commitFile(
        authUser, 
        repo, 
        run.targetFilePath, 
        run.newFileContent, 
        branchName, 
        `fix: resolve issue #${number}`,
        fileSha
      );
    }
    
    // 4. Create PR
    const prData = await createPullRequest(owner, repo, `${authUser}:${branchName}`, title, body);
    
    // Log success
    run.logs.push(`[${new Date().toISOString()}] Successfully raised PR: ${prData.html_url}`);
    await run.save();
    
    res.json({ prUrl: prData.html_url });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
