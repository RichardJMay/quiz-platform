// Retain the original six anchor IDs for links from earlier versions of the guide.
type Citation = readonly [id:number, authors:string, year:number, title:string, journal:string, pages:string, doiOrUrl:string]
type Topic = { heading:string; note:string; papers:Citation[] }

export const research:Topic[] = [
  {
    heading:'What does a baseline tell me?',
    note:'We use your first answers to choose what to practise. Research on pretesting also suggests that attempting a question before instruction can help you learn that particular material. Across studies, there was little or no average benefit for material the initial questions didn’t cover.',
    papers:[
      [7,'St. Hilaire, K. J., Chan, J. C. K., & Ahn, D.',2024,'Guessing as a learning intervention: A meta-analytic review of the prequestion effect','Psychonomic Bulletin & Review','31, 411–441','10.3758/s13423-023-02353-8'],
    ],
  },
  {
    heading:'How does adaptive practice choose terms?',
    note:'Bayesian Knowledge Tracing uses a history of answers to estimate how well you know each term. The estimate depends on assumptions about guessing, slips and learning. We use it to guide practice. Independent answers determine readiness.',
    papers:[
      [8,'Šarić-Grgić, I., Grubišić, A., & Gašpar, A.',2024,'Twenty-five years of Bayesian knowledge tracing: A systematic review','User Modeling and User-Adapted Interaction','34, 1127–1173','10.1007/s11257-023-09389-4'],
      [2,'Corbett, A. T., & Anderson, J. R.',1994,'Knowledge tracing: Modeling the acquisition of procedural knowledge','User Modeling and User-Adapted Interaction','4, 253–278','10.1007/BF01099821'],
    ],
  },
  {
    heading:'Why retrieve, check and revisit?',
    note:'Answering from memory gives you practice retrieving an idea. Feedback helps correct mistakes, especially when you’ve seen plausible wrong answers. Spacing those attempts gives you a chance to retrieve the idea again after a delay.',
    papers:[
      [9,'Yang, C., Luo, L., Vadillo, M. A., Yu, R., & Shanks, D. R.',2021,'Testing (quizzing) boosts classroom learning: A systematic and meta-analytic review','Psychological Bulletin','147, 399–435','10.1037/bul0000309'],
      [10,'Latimier, A., Peyre, H., & Ramus, F.',2021,'A meta-analytic review of the benefit of spacing out retrieval practice episodes on retention','Educational Psychology Review','33, 959–987','10.1007/s10648-020-09572-8'],
      [1,'Butler, A. C., & Roediger, H. L., III',2008,'Feedback enhances the positive effects and reduces the negative effects of multiple-choice testing','Memory & Cognition','36, 604–616','10.3758/MC.36.3.604'],
    ],
  },
  {
    heading:'Why fade hints and mix in familiar terms?',
    note:'Prompt fading gradually removes help. Interspersal mixes familiar tasks with new ones. When Volkert and colleagues taught children object labels, mixing in familiar tasks didn’t consistently speed up learning. Results depended partly on how correct answers were reinforced. The best mix for adult learners remains an open question.',
    papers:[
      [11,'Cengher, M., Budd, A., Farrell, N., & Fienup, D. M.',2018,'A review of prompt-fading procedures: Implications for effective and efficient skill acquisition','Journal of Developmental and Physical Disabilities','30, 155–173','10.1007/s10882-017-9575-8'],
      [3,'Volkert, V. M., Lerman, D. C., Trosclair, N., Addison, L., & Kodak, T.',2008,'An exploratory analysis of task-interspersal procedures while teaching object labels to children with autism','Journal of Applied Behavior Analysis','41, 335–350','10.1901/jaba.2008.41-335'],
    ],
  },
  {
    heading:'Why teach examples alongside near misses?',
    note:'In Bitesize, we keep the pigeon, key and food the same while changing what earns food. This is one way to make the critical feature clear. In the first experiment of the 2026 study below, matched pairs reduced errors and practice time. Both groups performed similarly on new examples and non-examples.',
    papers:[
      [12,'Williams, C. L., Woodard, R. E., Fowler, M. R., & Franks-Jacobucci, B. A.',2026,'Differential reinforcement using matched examples and nonexamples expedites the practice needed to learn concepts','Journal of the Experimental Analysis of Behavior','126, e70130','10.1002/jeab.70130'],
      [13,'Williams, C. L., & Roop, J. C.',2025,'Instruction consisting of a rule and set of examples and nonexamples reliably teaches concepts','Journal of the Experimental Analysis of Behavior','124, e70061','10.1002/jeab.70061'],
      [14,'Johnson, K., & Bulla, A. J.',2021,'Creating the components for teaching concepts','Behavior Analysis in Practice','14, 785–792','10.1007/s40617-021-00626-z'],
      [15,'Spencer, T. D.',2021,'Ten instructional design efforts to help behavior analysts take up the torch of Direct Instruction','Behavior Analysis in Practice','14, 816–830','10.1007/s40617-021-00640-1'],
    ],
  },
  {
    heading:'Why turn the question around?',
    note:'Naming a schedule and choosing a scenario are different tasks. We teach both directions explicitly. The word-pair study below explores a related distinction in language learning. To check generalisation, we also ask about situations you haven’t practised.',
    papers:[
      [16,'Webb, S.',2009,'The effects of receptive and productive learning of word pairs on vocabulary knowledge','RELC Journal','40, 360–376','10.1177/0033688209343854'],
      [17,'Pan, S. C., & Rickard, T. C.',2018,'Transfer of test-enhanced learning: Meta-analytic review and synthesis','Psychological Bulletin','144, 710–756','10.1037/bul0000151'],
      [5,'Stokes, T. F., & Baer, D. M.',1977,'An implicit technology of generalization','Journal of Applied Behavior Analysis','10, 349–367','10.1901/jaba.1977.10-349'],
    ],
  },
  {
    heading:'How can two familiar skills help with a new problem?',
    note:'Contingency adduction describes how a new situation can recruit previously learnt skills for a new purpose. Here you practise counting pecks and reading elapsed time separately, then predict one outcome using both. We teach the meaning of “conjunctive” with a different example first. You might then follow that verbal rule. A correct prediction alone cannot establish contingency adduction.',
    papers:[
      [26,'Layng, T. V. J., Twyman, J. S., & Stikeleather, G.',2004,'Engineering discovery learning: The contingency adduction of some precursors of textual responding in a beginning program','The Analysis of Verbal Behavior','20, 99–109','10.1007/BF03392997'],
      [27,'Andronis, P. T., Layng, T. V. J., & Goldiamond, I.',1997,'Contingency adduction of “symbolic aggression” by pigeons','The Analysis of Verbal Behavior','14, 5–17','10.1007/BF03392913'],
    ],
  },
  {
    heading:'Why replay the same pecks?',
    note:'On a conjunctive schedule both requirements must be met. On an alternative schedule the first requirement met is enough. Replaying the same pecks lets you check whether the familiar rule could explain the delivery. A choice between two names could also be a guess. This is an opportunity to respond by exclusion. A new timing pattern then checks whether you can apply the rule.',
    papers:[
      [30,'Herrnstein, R. J., & Morse, W. H.',1958,'A conjunctive schedule of reinforcement','Journal of the Experimental Analysis of Behavior','1, 15–24','10.1901/jeab.1958.1-15'],
      [31,'Rider, D. P.',1980,'Alternative fixed-ratio fixed-interval schedules of reinforcement','Journal of the Experimental Analysis of Behavior','33, 243–252','10.1901/jeab.1980.33-243'],
      [32,'Dixon, L. S.',1977,'The nature of control by spoken words over visual stimulus selection','Journal of the Experimental Analysis of Behavior','27, 433–442','10.1901/jeab.1977.27-433'],
    ],
  },
  {
    heading:'What can a fluency chart tell me?',
    note:'More correct answers per minute can reflect greater speed, improved accuracy or both. Compare runs in the same pack and format. A smaller bank leaves fewer options to scan. To see what you remember, try again after a break. To check application, tackle an unfamiliar case. Our sprint aims are practice targets. The chart draws on Precision Teaching conventions.',
    papers:[
      [18,'Evans, A. L., Bulla, A. J., & Kieta, A. R.',2021,'The Precision Teaching system: A synthesized definition, concept analysis, and process','Behavior Analysis in Practice','14, 559–576','10.1007/s40617-020-00502-2'],
      [19,'Doughty, S. S., Chase, P. N., & O’Shields, E. M.',2004,'Effects of rate building on fluent performance: A review and commentary','The Behavior Analyst','27, 7–23','10.1007/BF03392086'],
      [4,'Binder, C.',1996,'Behavioral fluency: Evolution of a new paradigm','The Behavior Analyst','19, 163–197','10.1007/BF03393163'],
      [6,'',2003,'Basic charting conventions for the daily Standard Celeration Chart','Journal of Precision Teaching and Celeration','19(2), charting guide','https://celeration.org/wp-content/uploads/2020/05/2003_JPTC_V19.02_00.pdf#page=47'],
    ],
  },
  {
    heading:'Why do correct choices disappear?',
    note:'A shrinking bank leaves fewer terms to scan. In a pharmacology exam, students answered questions with three options faster than those with four or five. In a separate study, people responded faster when they could see how close they were to earning a reward. Researchers call this a goal-gradient effect. Neither study tested disappearing choices in a sprint. A faster finish alone can’t tell us whether recall improved. To call removal negative reinforcement, we’d need evidence that removing a choice because of a correct response makes that response more likely in future.',
    papers:[
      [23,'Schneid, S. D., Armour, C., Park, Y. S., Yudkowsky, R., & Bordage, G.',2014,'Reducing the number of options on multiple-choice questions: Response time, psychometrics and standard setting','Medical Education','48, 1020–1027','10.1111/medu.12525'],
      [24,'Devine, S., Roy, M., Beierholm, U., & Otto, A. R.',2024,'Proximity to rewards modulates parameters of effortful control exertion','Journal of Experimental Psychology: General','153, 1257–1267','10.1037/xge0001561'],
      [25,'Edwards, T. L., & Poling, A.',2020,'Motivating operations and negative reinforcement','Perspectives on Behavior Science','43, 761–778','10.1007/s40614-020-00266-8'],
    ],
  },
  {
    heading:'Do we prefer a sprint that gets easier?',
    note:'Loewenstein and Prelec found that people sometimes prefer outcomes that improve over a sequence. That preference depends partly on how the sequence is presented. In a sprint, each correct match leaves one fewer option. You might enjoy that sense of progress even if the last question is the hardest. Whether learners prefer this format to a constant answer bank is an open question.',
    papers:[
      [28,'Loewenstein, G., & Prelec, D.',1993,'Preferences for sequences of outcomes','Psychological Review','100, 91–108','10.1037/0033-295X.100.1.91'],
    ],
  },
  {
    heading:'What do Battles add?',
    note:'Mixing similar categories gives you practice deciding which rule applies. A score or rival may encourage another attempt. Sailer and Homner found small average benefits for learning. The evidence for motivation was less consistent in more rigorous studies. The value of mixing examples also depends on the material. In studies using words, grouping similar items together often worked better. A win tells you about this match. Try a fresh example later to check what you remember.',
    papers:[
      [20,'Li, L., Hew, K. F., & Du, J.',2024,'Gamification enhances student intrinsic motivation, perceptions of autonomy and relatedness, but minimal impact on competency: A meta-analysis and systematic review','Educational Technology Research and Development','72, 765–796','10.1007/s11423-023-10337-7'],
      [21,'Sailer, M., & Homner, L.',2020,'The gamification of learning: A meta-analysis','Educational Psychology Review','32, 77–112','10.1007/s10648-019-09498-w'],
      [22,'Brunmair, M., & Richter, T.',2019,'Similarity matters: A meta-analysis of interleaved learning and its moderators','Psychological Bulletin','145, 1029–1052','10.1037/bul0000209'],
    ],
  },
]
