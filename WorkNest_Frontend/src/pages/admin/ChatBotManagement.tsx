import { v4 as uuidv4 } from "uuid";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ChatbotReply } from "@/components/ChatbotReply";
import { ChatbotTrainingBadge } from "@/components/admin/ChatbotTrainingBadge";
import { AdminChatbotStats } from "@/hooks/useAdminChatbotStats";
import React, { useState, useEffect } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { RecordList } from "@/components/ui/record-list";
import {
  MessageSquare,
  PlusCircle,
  Settings,
  Edit,
  Trash,
  Send,
  BarChart,
  RefreshCw,
  Plus,
} from "lucide-react";
import { Empty, notification } from "antd";
import chatbotService, {
  ChatIntent,
  ChatResponse,
  ChatTrainingPhrase,
  UnprocessedQuery,
  IntentDTO,
  ResponseDTO,
  ProcessQueryDTO,
} from "@/api/chatbotService";
import { useLanguage } from "@/contexts/LanguageContext";
import { tr } from "@/lib/i18n";

const lookupTemplates = [
  "job_by_skills", "job_count_by_skill", "job_count_by_category",
  "trending_skills", "popular_categories", "freelancer_lookup", "profile_jobs",
] as const;

function LookupSelector({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useLanguage();
  return (
    <div className="space-y-2">
      <Label>{t("cb.lookup.template")}</Label>
      <Select value={value || "static"} onValueChange={(v) => onChange(v === "static" ? "" : v)}>
        <SelectTrigger aria-label={t("cb.lookup.template")}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="static">{t("cb.lookup.static")}</SelectItem>
          {lookupTemplates.map((id) => (
            <SelectItem key={id} value={id}>{t(`cb.lookup.${id}`)}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value && <p className="text-sm text-muted-foreground">
        {t("cb.lookup.hint")}
      </p>}
    </div>
  );
}

const ChatbotManagement: React.FC = () => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("test");
  const composer = React.useRef<HTMLDivElement>(null);
  const intentDetails = React.useRef<HTMLDivElement>(null);
  const [chatMessage, setChatMessage] = useState("");
  const [sessionId, setSessionId] = useState<string>(() => uuidv4());
  const [chatHistory, setChatHistory] = useState<
    Array<{
      message: string;
      isBot: boolean;
      intent?: string;
      confidence?: number;
    }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [intents, setIntents] = useState<ChatIntent[]>([]);
  const [selectedIntent, setSelectedIntent] = useState<ChatIntent | null>(null);
  const [newIntent, setNewIntent] = useState<IntentDTO>({
    intentName: "",
    description: "",
    trainingPhrases: [""],
    responses: [""],
    requiresDbQuery: false,
    dbQuery: "",
  });

  const [unprocessedQueries, setUnprocessedQueries] = useState<
    UnprocessedQuery[]
  >([]);
  const [selectedQuery, setSelectedQuery] = useState<UnprocessedQuery | null>(
    null
  );
  const [processingData, setProcessingData] = useState<ProcessQueryDTO>({
    queryId: 0,
    intentName: "",
    responseText: "",
    requiresDbQuery: false,
    queryTemplate: "",
  });

  const { stats, refresh } = React.useContext(AdminChatbotStats);

  const [intentDialogOpen, setIntentDialogOpen] = useState(false);
  const [responseDialogOpen, setResponseDialogOpen] = useState(false);
  const [deleteIntentDialogOpen, setDeleteIntentDialogOpen] = useState(false);
  const [deleteResponseDialogOpen, setDeleteResponseDialogOpen] =
    useState(false);
  const [editIntentDialogOpen, setEditIntentDialogOpen] = useState(false);
  const [editResponseDialogOpen, setEditResponseDialogOpen] = useState(false);

  const [selectedResponse, setSelectedResponse] = useState<ChatResponse | null>(
    null
  );
  const [editResponse, setEditResponse] = useState<ResponseDTO>({
    responseText: "",
    requiresDbQuery: false,
    queryTemplate: "",
  });
  const [newIntentName, setNewIntentName] = useState<string>("");
  const [processingLoading, setProcessingLoading] = useState(false);

  useEffect(() => {
    if (chatHistory.length && composer.current?.contains(document.activeElement)) {
      composer.current.scrollIntoView({ block: "nearest" });
    }
  }, [chatHistory.length]);

  useEffect(() => {
    fetchIntents();
  }, []);

  useEffect(() => {
    if (activeTab !== "training") return;
    const controller = new AbortController();
    chatbotService.getUnprocessedQueries(20, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setUnprocessedQueries(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) notification.error({
          message: tr("common.error"),
          description: tr("cb.err.fetchQueries"),
        });
      });
    return () => controller.abort();
  }, [activeTab, stats]);

  const fetchIntents = async () => {
    try {
      const data = await chatbotService.getAllIntents();
      setIntents(data);
    } catch (error) {
      notification.error({
        message: tr("common.error"),
        description: tr("cb.err.fetchIntents"),
      });
      console.error(error);
    }
  };

  const fetchStatistics = async () => {
    try {
      await refresh();
    } catch {
      notification.error({
        message: tr("common.error"),
        description: tr("cb.err.fetchStats"),
      });
    }
  };

  const fetchIntentDetails = async (intentId: number) => {
    try {
      const data = await chatbotService.getIntentDetails(intentId);
      setSelectedIntent(data);

      return data;
    } catch (error) {
      notification.error({
        message: t("common.error"),
        description: t("cb.err.fetchIntent"),
      });
      console.error(error);
      return null;
    }
  };

  const sendMessage = async () => {
    if (loading || !chatMessage.trim() || chatMessage.length > 500) return;
    setChatHistory((prev) => [...prev, { message: chatMessage, isBot: false }]);
    setLoading(true);

    try {
      const response = await chatbotService.processMessage(
        sessionId,
        chatMessage
      );
      if (!response.detectedIntentName) void fetchStatistics();
      setChatHistory((prev) => [
        ...prev,
        {
          message: response.message,
          isBot: true,
          intent: response.detectedIntentName || undefined,
          confidence: response.confidence,
        },
      ]);
    } catch (error) {
      notification.error({
        message: t("common.error"),
        description: t("cb.err.chat"),
      });
      console.error(error);
      setChatHistory((prev) => [
        ...prev,
        {
          message: t("cb.err.chatReply"),
          isBot: true,
        },
      ]);
    } finally {
      setLoading(false);
      setChatMessage("");
    }
  };

  const resetChat = () => {
    setChatHistory([]);
    setSessionId(uuidv4());
  };
  const handleAddIntent = async () => {
    try {
      await chatbotService.addIntent(newIntent);
      notification.success({
        message: t("common.success"),
        description: t("cb.ok.intentAdded"),
      });
      fetchIntents();
      setIntentDialogOpen(false);
      resetNewIntent();
    } catch (error) {
      notification.error({
        message: t("common.error"),
        description: t("cb.err.addIntent"),
      });
      console.error(error);
    }
  };

  const handleUpdateIntent = async (intentId: number) => {
    if (!selectedIntent) return;
    try {
      const intentDTO: Partial<IntentDTO> = {
        intentName: selectedIntent.intentName,
        description: selectedIntent.description,
        trainingPhrases:
          selectedIntent.trainingPhrases?.map((p) => p.text ?? p.phraseText ?? "") || [],
      };

      await chatbotService.updateIntent(intentId, intentDTO);
      notification.success({
        message: t("common.success"),
        description: t("cb.ok.intentUpdated"),
      });
      fetchIntents();
      setEditIntentDialogOpen(false);
    } catch (error) {
      notification.error({
        message: t("common.error"),
        description: t("cb.err.updateIntent"),
      });
      console.error(error);
    }
  };

  const handleDeleteIntent = async () => {
    if (!selectedIntent) return;

    try {
      await chatbotService.deleteIntent(selectedIntent.id);
      notification.success({
        message: t("common.success"),
        description: t("cb.ok.intentDeleted"),
      });
      fetchIntents();
      setDeleteIntentDialogOpen(false);
      setSelectedIntent(null);
    } catch (error) {
      notification.error({
        message: t("common.error"),
        description: t("cb.err.deleteIntent"),
      });
      console.error(error);
    }
  };

  const handleAddResponse = async () => {
    if (!selectedIntent) return;

    try {
      await chatbotService.addResponse(selectedIntent.id, {
        ...editResponse,
        responseText: editResponse.text,
        text: undefined,
      });
      notification.success({
        message: t("common.success"),
        description: t("cb.ok.responseAdded"),
      });
      const updatedIntent = await fetchIntentDetails(selectedIntent.id);
      setSelectedIntent(updatedIntent);
      setResponseDialogOpen(false);
      resetEditResponse();
    } catch (error) {
      notification.error({
        message: t("common.error"),
        description: t("cb.err.addResponse"),
      });
      console.error(error);
    }
  };

  const handleUpdateResponse = async () => {
    if (!selectedResponse) return;

    try {
      await chatbotService.updateResponse(selectedResponse.id, {
        ...editResponse,
        responseText: editResponse.text,
        text: undefined,
      });
      notification.success({
        message: t("common.success"),
        description: t("cb.ok.responseUpdated"),
      });
      if (selectedIntent) {
        const updatedIntent = await fetchIntentDetails(selectedIntent.id);
        setSelectedIntent(updatedIntent);
      }
      setEditResponseDialogOpen(false);
    } catch (error) {
      notification.error({
        message: t("common.error"),
        description: t("cb.err.updateResponse"),
      });
      console.error(error);
    }
  };

  const handleDeleteResponse = async () => {
    if (!selectedResponse) return;

    try {
      await chatbotService.deleteResponse(selectedResponse.id);
      notification.success({
        message: t("common.success"),
        description: t("cb.ok.responseDeleted"),
      });
      if (selectedIntent) {
        const updatedIntent = await fetchIntentDetails(selectedIntent.id);
        setSelectedIntent(updatedIntent);
      }
      setDeleteResponseDialogOpen(false);
      setSelectedResponse(null);
    } catch (error) {
      notification.error({
        message: t("common.error"),
        description: t("cb.err.deleteResponse"),
      });
      console.error(error);
    }
  };

  const handleProcessQuery = async () => {
    if (!selectedQuery) return;

    setProcessingLoading(true);
    try {
      const queryData: ProcessQueryDTO = {
        queryId: selectedQuery.id,
        intentName:
          processingData.intentName === "new_intent"
            ? newIntentName.trim()
            : processingData.intentName,
        responseText: processingData.intentName === "new_intent" ? processingData.responseText?.trim() : undefined,
        requiresDbQuery: processingData.requiresDbQuery,
        queryTemplate: processingData.queryTemplate,
      };

      await chatbotService.processUnrecognizedQuery(queryData);
      notification.success({
        message: t("common.success"),
        description: t("cb.ok.queryProcessed"),
      });
      setUnprocessedQueries(current => current.filter(item => item.id !== selectedQuery.id));
      void fetchStatistics();
      fetchIntents();
      setSelectedQuery(null);
      resetProcessingData();
      setNewIntentName("");
    } catch (error) {
      notification.error({
        message: t("common.error"),
        description: t("cb.err.process"),
      });
      console.error(error);
    } finally {
      setProcessingLoading(false);
    }
  };

  const resetNewIntent = () => {
    setNewIntent({
      intentName: "",
      description: "",
      trainingPhrases: [""],
      responses: [""],
      requiresDbQuery: false,
      dbQuery: "",
    });
  };

  const resetEditResponse = () => {
    setEditResponse({
      text: "",
      requiresDbQuery: false,
      queryTemplate: "",
    });
  };

  const resetProcessingData = () => {
    setProcessingData({
      queryId: 0,
      intentName: "",
      responseText: "",
      requiresDbQuery: false,
      queryTemplate: "",
    });
  };

  const handleSelectIntent = async (intentId: number) => {
    if (await fetchIntentDetails(intentId)) {
      requestAnimationFrame(() => {
        const panel = intentDetails.current;
        if (!panel) return;
        const { top } = panel.getBoundingClientRect();
        if (top < 64 || top > window.innerHeight - 120) panel.scrollIntoView({ block: "start" });
      });
    }
  };

  return (
    <div className="space-y-4">
      <AdminPageHeader title={t("cb.title")} lead="admin.lead.chatbot">
        <Button className="border-primary-300" onClick={() => fetchStatistics()} variant="outline" size="sm">
          <RefreshCw className="h-4 w-4 mr-2" />
          {t("cb.reload")}
        </Button>
      </AdminPageHeader>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 md:grid-cols-4">
          <TabsTrigger value="test">
            <MessageSquare className="h-4 w-4 mr-2" />
            {t("cb.tab.test")}
          </TabsTrigger>
          <TabsTrigger value="training" className="min-w-0 gap-1.5 px-2">
            <PlusCircle className="hidden h-4 w-4 shrink-0 sm:block" />
            <span className="truncate">{t("cb.tab.train")}</span>
            <ChatbotTrainingBadge placement="tab" />
          </TabsTrigger>
          <TabsTrigger value="intents">
            <Settings className="h-4 w-4 mr-2" />
            {t("cb.tab.intents")}
          </TabsTrigger>
          <TabsTrigger value="statistics">
            <BarChart className="h-4 w-4 mr-2" />
            {t("cb.tab.stats")}
          </TabsTrigger>
        </TabsList>

        {/* Test ChatBot Tab */}
        <TabsContent value="test">
          <div className="grid grid-cols-1 gap-6">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>{t("cb.tab.test")}</CardTitle>
                <CardDescription>
                  {t("cb.test.desc")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex min-h-[min(500px,55dvh)] flex-col">
                  <div className="mb-4 flex-1 space-y-4 rounded-md border p-4">
                    {chatHistory.length === 0 ? (
                      <div className="text-center text-muted-foreground py-12">
                        <Empty description={t("cb.test.empty")} />
                      </div>
                    ) : (
                      chatHistory.map((chat, index) => (
                        <div
                          key={index}
                          className={`flex ${chat.isBot ? "justify-start" : "justify-end"
                            }`}
                        >
                          <div
                            className={`max-w-[80%] rounded-lg p-3 ${chat.isBot
                              ? "bg-secondary text-secondary-foreground"
                              : "bg-primary text-primary-foreground"
                              }`}
                          >
                            {chat.isBot
                              ? <ChatbotReply text={chat.message} />
                              : <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{chat.message}</p>}
                            {chat.isBot && chat.intent && (
                              <div className="mt-1 text-xs">
                                <span className="opacity-70">
                                  {t("cb.intent")}: {chat.intent}{" "}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <div ref={composer} className="flex flex-wrap gap-2 sm:flex-nowrap">
                    <Input
                      value={chatMessage}
                      maxLength={500}
                      onChange={(e) => setChatMessage(e.target.value)}
                      aria-label={t("cb.typeMessageLabel")} placeholder={t("cb.typeMessage")}
                      onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                    />
                    <Button className="hover:bg-primary-700"
                      onClick={sendMessage}
                      disabled={loading || !chatMessage.trim()}
                    >
                      <Send className="h-4 w-4 mr-2" />
                      {t("cb.send")}
                    </Button>
                    <Button className="border-primary-300" variant="outline" aria-label={t("cb.resetChat")} onClick={resetChat}>
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        {/* Training Tab */}
        <TabsContent value="training">
          <div className="grid grid-cols-1 gap-6">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>{t("cb.unprocessed")}</CardTitle>
                <CardDescription>
                  {t("cb.unprocessed.desc")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <RecordList className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("cb.col.content")}</TableHead>
                        <TableHead>{t("cb.col.frequency")}</TableHead>
                        <TableHead>{t("cb.col.user")}</TableHead>
                        <TableHead>{t("adm.col.createdAt")}</TableHead>
                        <TableHead>{t("common.actions")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {unprocessedQueries.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8">
                            <Empty description={t("cb.unprocessed.empty")} />
                          </TableCell>
                        </TableRow>
                      ) : (
                        unprocessedQueries.map((query) => (
                          <TableRow key={query.id}>
                            <TableCell data-label={t("cb.col.content")} className="max-w-xs font-medium">
                              {query.text}
                            </TableCell>
                            <TableCell data-label={t("cb.col.frequency")}>
                              <Badge variant="secondary">
                                {query.frequency}
                              </Badge>
                            </TableCell>
                            <TableCell data-label={t("cb.col.user")}>
                              {query.userEmail || "Anonymous"}
                            </TableCell>
                            <TableCell data-label={t("adm.col.createdAt")}>
                              {new Date(query.createdAt).toLocaleDateString()}
                            </TableCell>
                            <TableCell data-label={t("common.actions")}>
                              <Button
                                size="sm"
                                onClick={() => {
                                  setSelectedQuery(query);
                                  setNewIntentName("");
                                  setProcessingData({
                                    queryId: query.id,
                                    intentName: "",
                                    responseText: "",
                                    requiresDbQuery: false,
                                    queryTemplate: "",
                                  });
                                }}
                              >
                                {t("cb.process")}
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </RecordList>
                <div className="mt-4 flex justify-between">
                  <Button
                    className="border-primary-300"
                    variant="outline"
                    size="sm"
                    onClick={() => fetchStatistics()}
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    {t("cb.reload")}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {selectedQuery && (
              <Card>
                <CardHeader>
                  <CardTitle>{t("cb.processQuestion")}</CardTitle>
                  <CardDescription>
                    {t("cb.process.desc")}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <Label>{t("cb.userQuestion")}</Label>
                      <div className="p-3 bg-muted rounded-md mt-1">
                        {selectedQuery.text}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>{t("cb.assignIntent")}</Label>
                      <Select
                        value={processingData.intentName}
                        onValueChange={(value) => {
                          if (value === "new_intent") {
                            setNewIntentName("");
                          }
                          setProcessingData({
                            ...processingData,
                            intentName: value,
                          });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={t("cb.selectIntent")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ignored_query">
                            {t("cb.skipQuestion")}
                          </SelectItem>
                          {intents.map((intent) => (
                            <SelectItem
                              key={intent.id}
                              value={intent.intentName}
                            >
                              {intent.intentName}
                            </SelectItem>
                          ))}
                          <SelectItem value="new_intent">
                            {t("cb.createIntentOption")}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {processingData.intentName &&
                      processingData.intentName !== "ignored_query" && (
                        <>
                          {processingData.intentName === "new_intent" && (
                            <div className="space-y-2">
                              <Label>{t("cb.newIntentName")}</Label>
                              <Input
                                value={newIntentName}
                                onChange={(e) =>
                                  setNewIntentName(e.target.value)
                                }
                                placeholder={t("cb.newIntentNamePlaceholder")}
                              />
                              <Label htmlFor="newTopicResponse">{t("cb.responseText")}</Label>
                              <Textarea
                                id="newTopicResponse"
                                value={processingData.responseText ?? ""}
                                onChange={(e) => setProcessingData({
                                  ...processingData, responseText: e.target.value,
                                })}
                                placeholder={t("cb.responseTextPlaceholder")}
                              />
                            </div>
                          )}
                        </>
                      )}

                    <div className="flex justify-between mt-4">
                      <Button
                        variant="outline"
                        onClick={() => setSelectedQuery(null)}
                      >
                        {t("common.close")}
                      </Button>
                      <Button
                        onClick={handleProcessQuery}
                        disabled={
                          processingLoading ||
                          !processingData.intentName ||
                          (processingData.intentName === "new_intent" &&
                            (!newIntentName.trim() || !processingData.responseText?.trim()))
                        }
                      >
                        {processingLoading ? (
                          <>
                            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                            {t("cb.processing")}
                          </>
                        ) : (
                          <>{t("cb.processQuestion")}</>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Intents Management Tab */}
        <TabsContent value="intents">
          <div className="grid grid-cols-1 gap-6 [overflow-wrap:anywhere] md:grid-cols-3">
            <Card className="min-w-0">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle>{t("cb.intents")}</CardTitle>
                <Button
                  className="border-primary-300"
                  variant="outline"
                  size="sm"
                  onClick={() => setIntentDialogOpen(true)}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  {t("cb.createIntent")}
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {intents.length === 0 ? (
                    <div className="text-center py-4 text-muted-foreground">
                      <Empty description={t("cb.noIntents")} />
                    </div>
                  ) : (
                    intents.map((intent) => (
                      <div
                        key={intent.id}
                        className={`p-3 rounded-md cursor-pointer transition-colors ${selectedIntent?.id === intent.id
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary hover:bg-secondary/80"
                          }`}
                        onClick={() => handleSelectIntent(intent.id)}
                      >
                        <div className="font-medium">{intent.intentName}</div>
                        {intent.description && (
                          <div className="text-sm opacity-90">
                            {intent.description}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            <Card ref={intentDetails} className="min-w-0 scroll-mt-20 self-start md:col-span-2">
              {selectedIntent ? (
                <>
                  <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-2">
                    <div className="min-w-0">
                      <CardTitle>{selectedIntent.intentName}</CardTitle>
                      <CardDescription>
                        {selectedIntent.description}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        className="border-primary-300"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditIntentDialogOpen(true)}
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        {t("adm.edit")}
                      </Button>
                      <Button
                        className="border-primary-300"
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteIntentDialogOpen(true)}
                      >
                        <Trash className="h-4 w-4 mr-2" />
                        {t("adm.delete")}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      <div>
                        <h3 className="text-lg font-medium mb-2">
                          {t("cb.trainingPhrases")}
                        </h3>
                        <div className="space-y-2">
                          {selectedIntent.trainingPhrases &&
                            selectedIntent.trainingPhrases.length > 0 ? (
                            selectedIntent.trainingPhrases.map(
                              (phrase, index) => (
                                <div
                                  key={index}
                                  className="flex justify-between items-center p-2 bg-secondary rounded-md"
                                >
                                  <span>{phrase.text}</span>
                                  <Badge variant="outline">
                                    {phrase.frequency || 1}
                                  </Badge>
                                </div>
                              )
                            )
                          ) : (
                            <div className="text-center py-4 text-muted-foreground">
                              <Empty description={t("cb.noPhrases")} />
                            </div>
                          )}
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <h3 className="text-lg font-medium">{t("cb.answers")}</h3>
                          <Button
                            className="border-primary-300"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              resetEditResponse();
                              setResponseDialogOpen(true);
                            }}
                          >
                            <Plus className="h-4 w-4 mr-2" />
                            {t("cb.addAnswer")}
                          </Button>
                        </div>

                        <div className="space-y-3">
                          {selectedIntent.responses &&
                            selectedIntent.responses.length > 0 ? (
                            selectedIntent.responses.map((response) => (
                              <div
                                key={response.id}
                                className="border rounded-md p-3"
                              >
                                <div className="flex justify-between items-start">
                                  <div className="space-y-1 flex-1">
                                    <p>{response.text}</p>
                                    {response.requiresDbQuery && (
                                      <Badge>{t(`cb.lookup.${lookupTemplates.find(id => id === response.queryTemplate) ?? "choose"}`)}</Badge>
                                    )}
                                  </div>
                                  <div className="flex space-x-1 ml-2">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => {
                                        setSelectedResponse(response);
                                        setEditResponse({
                                          text: response.text ?? response.responseText ?? "",
                                          requiresDbQuery:
                                            response.requiresDbQuery,
                                          queryTemplate:
                                            response.queryTemplate || "",
                                        });
                                        setEditResponseDialogOpen(true);
                                      }}
                                    >
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => {
                                        setSelectedResponse(response);
                                        setDeleteResponseDialogOpen(true);
                                      }}
                                    >
                                      <Trash className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="text-center py-4 text-muted-foreground">
                              {t("cb.noResponses")}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </>
              ) : (
                <div className="flex items-center justify-center h-full py-12 text-center">
                  <div className="space-y-2">
                    <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground" />
                    <h3 className="text-lg font-medium">
                      {t("cb.noIntentSelected")}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {t("cb.noIntentSelected.desc")}
                    </p>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </TabsContent>
        {/* Statistics Tab */}
        <TabsContent value="statistics">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {t("cb.stat.sessions")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats?.totalConversations || 0}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {t("cb.stat.messages")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats?.totalMessages || 0}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {t("cb.stat.unprocessed")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats?.unrecognizedQueries || 0}
                </div>
              </CardContent>
            </Card>

            <Card className="col-span-full">
              <CardHeader>
                <CardTitle>{t("cb.topIntents")}</CardTitle>
                <CardDescription>
                  {t("cb.topIntents.desc")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {stats?.topIntents && stats.topIntents.length > 0 ? (
                  <div className="space-y-8">
                    {stats.topIntents.map((item, i) => (
                      <div key={i} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="font-medium">{item.intent}</div>
                          <div className="text-sm text-muted-foreground">
                            {t("cb.matches").replace("{count}", String(item.count))}
                          </div>
                        </div>
                        <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary"
                            style={{
                              width: `${(item.count /
                                Math.max(
                                  ...stats.topIntents.map((i) => i.count)
                                )) *
                                100
                                }%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    No data available. Start using the chatbot to generate
                    statistics.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* New Intent Dialog */}
      <Dialog open={intentDialogOpen} onOpenChange={setIntentDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("cb.createIntent")}</DialogTitle>
            <DialogDescription>
              {t("cb.create.desc")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="intentName">{t("cb.intentName")}</Label>
              <Input
                id="intentName"
                value={newIntent.intentName}
                onChange={(e) =>
                  setNewIntent({ ...newIntent, intentName: e.target.value })
                }
                placeholder={t("cb.intentNamePlaceholder")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="intentDescription">{t("cb.descOptional")}</Label>
              <Textarea
                id="intentDescription"
                value={newIntent.description}
                onChange={(e) =>
                  setNewIntent({ ...newIntent, description: e.target.value })
                }
                placeholder={t("cb.intentDescPlaceholder")}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("cb.trainingPhrases")}</Label>
              {newIntent.trainingPhrases.map((phrase, index) => (
                <div key={index} className="flex space-x-2">
                  <Input
                    value={phrase}
                    onChange={(e) => {
                      const updated = [...newIntent.trainingPhrases];
                      updated[index] = e.target.value;
                      setNewIntent({ ...newIntent, trainingPhrases: updated });
                    }}
                    placeholder={t("cb.phraseN").replace("{n}", String(index + 1))}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      const updated = newIntent.trainingPhrases.filter(
                        (_, i) => i !== index
                      );
                      setNewIntent({ ...newIntent, trainingPhrases: updated });
                    }}
                    disabled={newIntent.trainingPhrases.length <= 1}
                  >
                    <Trash className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-2"
                onClick={() => {
                  setNewIntent({
                    ...newIntent,
                    trainingPhrases: [...newIntent.trainingPhrases, ""],
                  });
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                {t("cb.addPhrase")}
              </Button>
            </div>
            <div className="space-y-2">
              <Label>{t("cb.responses")}</Label>
              {newIntent.responses.map((response, index) => (
                <div key={index} className="flex space-x-2">
                  <Textarea
                    value={response}
                    onChange={(e) => {
                      const updated = [...newIntent.responses];
                      updated[index] = e.target.value;
                      setNewIntent({ ...newIntent, responses: updated });
                    }}
                    placeholder={t("cb.responseN").replace("{n}", String(index + 1))}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      const updated = newIntent.responses.filter(
                        (_, i) => i !== index
                      );
                      setNewIntent({ ...newIntent, responses: updated });
                    }}
                    disabled={newIntent.responses.length <= 1}
                  >
                    <Trash className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-2"
                onClick={() => {
                  setNewIntent({
                    ...newIntent,
                    responses: [...newIntent.responses, ""],
                  });
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                {t("cb.addResponse")}
              </Button>
            </div>
            <LookupSelector
              value={newIntent.requiresDbQuery ? newIntent.dbQuery : ""}
              onChange={(value) => setNewIntent({
                ...newIntent, requiresDbQuery: !!value, dbQuery: value,
              })}
            />
          </div>
          <DialogFooter className="sm:justify-between">
            <Button
              className="border-primary-300"
              variant="outline"
              onClick={() => {
                setIntentDialogOpen(false);
                resetNewIntent();
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button
              className="hover:bg-primary-700"
              onClick={handleAddIntent}
              disabled={
                !newIntent.intentName ||
                newIntent.trainingPhrases.some((p) => !p) ||
                newIntent.responses.some((r) => !r)
              }
            >
              {t("cb.createIntentBtn")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Intent Dialog */}
      <Dialog
        open={editIntentDialogOpen}
        onOpenChange={setEditIntentDialogOpen}
      >
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("cb.editIntent")}</DialogTitle>
            <DialogDescription>
              {t("cb.editIntent.desc")}
            </DialogDescription>
          </DialogHeader>
          {selectedIntent && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="editIntentName">{t("cb.intentName")}</Label>
                <Input
                  id="editIntentName"
                  value={selectedIntent.intentName}
                  onChange={(e) =>
                    setSelectedIntent({
                      ...selectedIntent,
                      intentName: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editIntentDescription">{t("adm.col.description")}</Label>
                <Textarea
                  id="editIntentDescription"
                  value={selectedIntent.description}
                  onChange={(e) =>
                    setSelectedIntent({
                      ...selectedIntent,
                      description: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>{t("cb.trainingPhrases")}</Label>
                {selectedIntent.trainingPhrases &&
                  selectedIntent.trainingPhrases.map((phrase, index) => (
                    <div key={index} className="flex space-x-2">
                      <Input
                        value={phrase.text}
                        onChange={(e) => {
                          const updated = [...selectedIntent.trainingPhrases!];
                          updated[index] = { ...phrase, text: e.target.value };
                          setSelectedIntent({
                            ...selectedIntent,
                            trainingPhrases: updated,
                          });
                        }}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          const updated =
                            selectedIntent.trainingPhrases!.filter(
                              (_, i) => i !== index
                            );
                          setSelectedIntent({
                            ...selectedIntent,
                            trainingPhrases: updated,
                          });
                        }}
                      >
                        <Trash className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full mt-2"
                  onClick={() => {
                    const newPhrase: ChatTrainingPhrase = {
                      id: 0,
                      text: "",
                      isProcessed: true,
                      frequency: 1,
                      createdAt: new Date().toISOString(),
                    };
                    setSelectedIntent({
                      ...selectedIntent,
                      trainingPhrases: [
                        ...(selectedIntent.trainingPhrases || []),
                        newPhrase,
                      ],
                    });
                  }}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  {t("cb.addPhrase")}
                </Button>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              className="border-primary-300"
              variant="outline"
              onClick={() => setEditIntentDialogOpen(false)}
            >
              {t("common.close")}
            </Button>
            <Button
              className="hover:bg-primary-700"
              onClick={() =>
                selectedIntent && handleUpdateIntent(selectedIntent.id)
              }
              disabled={!selectedIntent?.intentName}
            >
              {t("cb.updateIntent")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Intent Confirmation */}
      <AlertDialog
        open={deleteIntentDialogOpen}
        onOpenChange={setDeleteIntentDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("cb.deleteIntent.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("cb.deleteIntent.desc").replace("{name}", selectedIntent?.intentName ?? "")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-primary-300">{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteIntent}
              className="bg-destructive text-destructive-foreground bg-primary-500 hover:bg-primary-700 text-white"
            >
              {t("adm.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Thêm phản hồi Dialog */}
      <Dialog open={responseDialogOpen} onOpenChange={setResponseDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("cb.addResponse")}</DialogTitle>
            <DialogDescription>
              {t("cb.addResponse.desc").replace("{name}", selectedIntent?.intentName ?? "")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="text">{t("cb.responseText")}</Label>
              <Textarea
                id="text"
                value={editResponse.text}
                onChange={(e) =>
                  setEditResponse({ ...editResponse, text: e.target.value })
                }
                placeholder={t("cb.responseTextPlaceholder")}
                rows={4}
              />
            </div>
            <LookupSelector
              value={editResponse.requiresDbQuery ? editResponse.queryTemplate : ""}
              onChange={(value) => setEditResponse({
                ...editResponse, requiresDbQuery: !!value, queryTemplate: value,
              })}
            />
          </div>
          <DialogFooter>
            <Button
              className="border-primary-300"
              variant="outline"
              onClick={() => {
                setResponseDialogOpen(false);
                resetEditResponse();
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button
              className="hover:bg-primary-700"
              onClick={handleAddResponse}
              disabled={
                !editResponse.text ||
                (editResponse.requiresDbQuery && !editResponse.queryTemplate)
              }
            >
              {t("cb.addResponse")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Response Dialog */}
      <Dialog
        open={editResponseDialogOpen}
        onOpenChange={setEditResponseDialogOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("cb.editResponse")}</DialogTitle>
            <DialogDescription>
              {t("cb.editResponse.desc").replace("{name}", selectedIntent?.intentName ?? "")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edittext">{t("cb.responseText")}</Label>
              <Textarea
                id="edittext"
                value={editResponse.text}
                onChange={(e) =>
                  setEditResponse({ ...editResponse, text: e.target.value })
                }
                placeholder={t("cb.responseTextPlaceholder")}
                rows={4}
              />
            </div>
            <LookupSelector
              value={editResponse.requiresDbQuery ? editResponse.queryTemplate : ""}
              onChange={(value) => setEditResponse({
                ...editResponse, requiresDbQuery: !!value, queryTemplate: value,
              })}
            />
          </div>
          <DialogFooter>
            <Button
              className="border-primary-300"
              variant="outline"
              onClick={() => setEditResponseDialogOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              className="hover:bg-primary-700"
              onClick={handleUpdateResponse}
              disabled={
                !editResponse.text ||
                (editResponse.requiresDbQuery && !editResponse.queryTemplate)
              }
            >
              {t("cb.updateResponse")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Xoá phản hồi Confirmation */}
      <AlertDialog
        open={deleteResponseDialogOpen}
        onOpenChange={setDeleteResponseDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("cb.deleteResponse")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("cb.deleteResponse.confirm")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-primary-300">{t("common.close")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteResponse}
              className="bg-primary text-white hover:bg-primary-700"
            >
              {t("adm.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ChatbotManagement;
